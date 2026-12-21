import { createHash, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import type { MiddlewareHandler } from "hono";
import { db } from "../db/client.js";
import { rooms, type RoomRow } from "../db/schema.js";

export type AppEnv = {
  Variables: {
    room: RoomRow;
  };
};

export function hashHostToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const requireHost: MiddlewareHandler<AppEnv> = async (c, next) => {
  const roomId = c.req.param("id");
  if (!roomId) {
    return c.json({ error: "ルームIDが不正です" }, 400);
  }

  const header = c.req.header("authorization");
  if (!header) {
    return c.json({ error: "認証情報がありません" }, 401);
  }

  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match || !match[1].trim()) {
    return c.json({ error: "認証情報の形式が不正です" }, 401);
  }

  const [room] = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
  if (!room) {
    return c.json({ error: "ルームが見つかりません" }, 404);
  }

  const provided = createHash("sha256").update(match[1].trim()).digest();
  const expected = Buffer.from(room.hostTokenHash, "hex");

  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return c.json({ error: "主催者権限がありません" }, 403);
  }

  c.set("room", room);
  await next();
};
