import { randomBytes, randomUUID } from "node:crypto";
import { and, count, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { Hono } from "hono";
import {
  addItemSchema,
  addRightItemSchema,
  createRoomSchema,
  drawStartSchema,
  rightStatusSchema,
  spinSchema,
  type ActiveDraw,
  type HistoryEntry,
  type RoomCounts,
  type Slot,
} from "@triplette/shared";
import { db, type Db } from "../db/client.js";
import { draws, items, rooms, type DrawRow } from "../db/schema.js";
import { hashHostToken, requireHost, type AppEnv } from "../lib/auth.js";
import { HttpError, parseBody } from "../lib/http.js";

export const roomsRoute = new Hono<AppEnv>();

function emptyCounts(): RoomCounts {
  return {
    left: { remaining: 0, total: 0 },
    middle: { remaining: 0, total: 0 },
    right: { remaining: 0, total: 0 },
  };
}

async function getCounts(client: Db, roomId: string): Promise<RoomCounts> {
  const rows = await client
    .select({
      slot: items.slot,
      isDrawn: items.isDrawn,
      value: count(),
    })
    .from(items)
    .where(eq(items.roomId, roomId))
    .groupBy(items.slot, items.isDrawn);

  const counts = emptyCounts();
  for (const row of rows) {
    const amount = Number(row.value);
    counts[row.slot].total += amount;
    if (!row.isDrawn) {
      counts[row.slot].remaining += amount;
    }
  }
  return counts;
}

async function loadItemTexts(client: Db, ids: Array<string | null>): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (uniqueIds.length === 0) return new Map();

  const rows = await client
    .select({ id: items.id, text: items.text })
    .from(items)
    .where(inArray(items.id, uniqueIds));

  return new Map(rows.map((row) => [row.id, row.text]));
}

function toActiveDraw(draw: DrawRow, textMap: Map<string, string>): ActiveDraw {
  return {
    id: draw.id,
    participantName: draw.participantName,
    leftText: draw.leftItemId ? (textMap.get(draw.leftItemId) ?? null) : null,
    middleText: draw.middleItemId ? (textMap.get(draw.middleItemId) ?? null) : null,
    rightText: draw.rightItemId ? (textMap.get(draw.rightItemId) ?? null) : null,
    createdAt: draw.createdAt.toISOString(),
  };
}

// --- 公開エンドポイント ---

roomsRoute.post("/", async (c) => {
  const input = await parseBody(c, createRoomSchema);
  const roomId = randomUUID();
  const hostToken = randomBytes(32).toString("hex");
  const now = new Date();

  await db.insert(rooms).values({
    id: roomId,
    name: input.name,
    labelLeft: input.labelLeft,
    labelMiddle: input.labelMiddle,
    labelRight: input.labelRight,
    hostTokenHash: hashHostToken(hostToken),
    isRightOpen: true,
    createdAt: now,
  });

  return c.json({ roomId, hostToken }, 201);
});

roomsRoute.get("/:id/public", async (c) => {
  const roomId = c.req.param("id");
  const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
  if (!room) {
    throw new HttpError(404, "ルームが見つかりません");
  }

  return c.json({
    roomId: room.id,
    name: room.name,
    labelRight: room.labelRight,
    isRightOpen: room.isRightOpen,
  });
});

roomsRoute.post("/:id/right-items", async (c) => {
  const roomId = c.req.param("id");
  const input = await parseBody(c, addRightItemSchema);

  await db.transaction(async (tx) => {
    const [room] = await tx
      .select({ id: rooms.id, isRightOpen: rooms.isRightOpen })
      .from(rooms)
      .where(eq(rooms.id, roomId))
      .limit(1)
      .for("update");

    if (!room) {
      throw new HttpError(404, "ルームが見つかりません");
    }
    if (!room.isRightOpen) {
      throw new HttpError(403, "現在受付を締め切っています");
    }

    await tx.insert(items).values({
      id: randomUUID(),
      roomId,
      slot: "right",
      text: input.text,
      isDrawn: false,
      createdAt: new Date(),
    });
  });

  return c.json({ ok: true });
});

// --- 主催者向けエンドポイント ---

roomsRoute.get("/:id/host", requireHost, async (c) => {
  const room = c.get("room");

  const [counts, activeRows, completedRows] = await Promise.all([
    getCounts(db, room.id),
    db
      .select()
      .from(draws)
      .where(and(eq(draws.roomId, room.id), isNull(draws.completedAt)))
      .orderBy(desc(draws.createdAt))
      .limit(1),
    db
      .select()
      .from(draws)
      .where(and(eq(draws.roomId, room.id), isNotNull(draws.completedAt)))
      .orderBy(desc(draws.completedAt)),
  ]);

  const activeRow = activeRows[0] ?? null;
  const allIds: Array<string | null> = activeRow
    ? [activeRow.leftItemId, activeRow.middleItemId, activeRow.rightItemId]
    : [];
  for (const draw of completedRows) {
    allIds.push(draw.leftItemId, draw.middleItemId, draw.rightItemId);
  }
  const textMap = await loadItemTexts(db, allIds);

  const activeDraw = activeRow ? toActiveDraw(activeRow, textMap) : null;
  const history: HistoryEntry[] = completedRows.map((draw) => ({
    id: draw.id,
    participantName: draw.participantName,
    leftText: draw.leftItemId ? (textMap.get(draw.leftItemId) ?? "") : "",
    middleText: draw.middleItemId ? (textMap.get(draw.middleItemId) ?? "") : "",
    rightText: draw.rightItemId ? (textMap.get(draw.rightItemId) ?? "") : "",
    completedAt: (draw.completedAt ?? draw.createdAt).toISOString(),
  }));

  return c.json({
    room: {
      id: room.id,
      name: room.name,
      labelLeft: room.labelLeft,
      labelMiddle: room.labelMiddle,
      labelRight: room.labelRight,
      isRightOpen: room.isRightOpen,
      createdAt: room.createdAt.toISOString(),
    },
    counts,
    activeDraw,
    history,
  });
});

roomsRoute.post("/:id/items", requireHost, async (c) => {
  const room = c.get("room");
  const input = await parseBody(c, addItemSchema);

  await db.insert(items).values({
    id: randomUUID(),
    roomId: room.id,
    slot: input.slot,
    text: input.text,
    isDrawn: false,
    createdAt: new Date(),
  });

  const counts = await getCounts(db, room.id);
  return c.json({ ok: true, counts });
});

roomsRoute.patch("/:id/right-status", requireHost, async (c) => {
  const room = c.get("room");
  const input = await parseBody(c, rightStatusSchema);

  await db
    .update(rooms)
    .set({ isRightOpen: input.isRightOpen })
    .where(eq(rooms.id, room.id));

  return c.json({ isRightOpen: input.isRightOpen });
});

roomsRoute.post("/:id/draw/start", requireHost, async (c) => {
  const room = c.get("room");
  const input = await parseBody(c, drawStartSchema);

  const activeDraw = await db.transaction(async (tx) => {
    // 同一ルームの開始処理を直列化する
    await tx
      .select({ id: rooms.id })
      .from(rooms)
      .where(eq(rooms.id, room.id))
      .limit(1)
      .for("update");

    const [existing] = await tx
      .select({ id: draws.id })
      .from(draws)
      .where(and(eq(draws.roomId, room.id), isNull(draws.completedAt)))
      .limit(1)
      .for("update");

    if (existing) {
      throw new HttpError(409, "既に進行中の抽選があります");
    }

    const id = randomUUID();
    const now = new Date();
    await tx.insert(draws).values({
      id,
      roomId: room.id,
      participantName: input.participantName,
      createdAt: now,
    });

    return {
      id,
      participantName: input.participantName,
      leftText: null,
      middleText: null,
      rightText: null,
      createdAt: now.toISOString(),
    } satisfies ActiveDraw;
  });

  return c.json({ activeDraw });
});

roomsRoute.post("/:id/draw/spin", requireHost, async (c) => {
  const room = c.get("room");
  const input = await parseBody(c, spinSchema);

  const result = await db.transaction(async (tx) => {
    const txDb = tx as unknown as Db;
    // draws 行のロックを確実にするため、先にルーム行もロックする
    await tx
      .select({ id: rooms.id })
      .from(rooms)
      .where(eq(rooms.id, room.id))
      .limit(1)
      .for("update");

    const [drawRow] = await tx
      .select()
      .from(draws)
      .where(and(eq(draws.roomId, room.id), isNull(draws.completedAt)))
      .orderBy(desc(draws.createdAt))
      .limit(1)
      .for("update");

    if (!drawRow) {
      throw new HttpError(409, "進行中の抽選がありません");
    }

    let expected: Slot;
    if (!drawRow.leftItemId) {
      expected = "left";
    } else if (!drawRow.middleItemId) {
      expected = "middle";
    } else if (!drawRow.rightItemId) {
      expected = "right";
    } else {
      throw new HttpError(409, "抽選は既に完了しています");
    }

    if (input.slot !== expected) {
      throw new HttpError(409, "左 → 中 → 右の順で抽選してください");
    }

    const [item] = await tx
      .select({ id: items.id, text: items.text })
      .from(items)
      .where(
        and(
          eq(items.roomId, room.id),
          eq(items.slot, input.slot),
          eq(items.isDrawn, false),
        ),
      )
      .orderBy(sql`RAND()`)
      .limit(1)
      .for("update");

    if (!item) {
      throw new HttpError(409, "抽選可能な選択肢がありません");
    }

    const now = new Date();

    const updateResult = await tx
      .update(items)
      .set({ isDrawn: true, drawnAt: now })
      .where(and(eq(items.id, item.id), eq(items.isDrawn, false)));

    if ((updateResult[0]?.affectedRows ?? 0) !== 1) {
      throw new HttpError(409, "選択肢の確定に失敗しました。もう一度お試しください");
    }

    const leftItemId = input.slot === "left" ? item.id : drawRow.leftItemId;
    const middleItemId = input.slot === "middle" ? item.id : drawRow.middleItemId;
    const rightItemId = input.slot === "right" ? item.id : drawRow.rightItemId;
    const completedAt = input.slot === "right" ? now : null;

    await tx
      .update(draws)
      .set({
        leftItemId,
        middleItemId,
        rightItemId,
        completedAt,
      })
      .where(eq(draws.id, drawRow.id));

    const [remainingRow] = await tx
      .select({ value: count() })
      .from(items)
      .where(
        and(
          eq(items.roomId, room.id),
          eq(items.slot, input.slot),
          eq(items.isDrawn, false),
        ),
      );

    const textMap = await loadItemTexts(txDb, [leftItemId, middleItemId, rightItemId]);
    const activeDraw: ActiveDraw = {
      id: drawRow.id,
      participantName: drawRow.participantName,
      leftText: leftItemId ? (textMap.get(leftItemId) ?? null) : null,
      middleText: middleItemId ? (textMap.get(middleItemId) ?? null) : null,
      rightText: rightItemId ? (textMap.get(rightItemId) ?? null) : null,
      createdAt: drawRow.createdAt.toISOString(),
    };

    let completedDraw: HistoryEntry | undefined;
    if (completedAt) {
      completedDraw = {
        id: drawRow.id,
        participantName: drawRow.participantName,
        leftText: activeDraw.leftText ?? "",
        middleText: activeDraw.middleText ?? "",
        rightText: activeDraw.rightText ?? "",
        completedAt: completedAt.toISOString(),
      };
    }

    return {
      slot: input.slot,
      text: item.text,
      remainingCount: Number(remainingRow?.value ?? 0),
      activeDraw,
      ...(completedDraw ? { completedDraw } : {}),
    };
  });

  return c.json(result);
});
