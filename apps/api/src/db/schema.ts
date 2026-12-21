import {
  boolean,
  datetime,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";

export const rooms = mysqlTable("rooms", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull().default(""),
  labelLeft: varchar("label_left", { length: 50 }).notNull(),
  labelMiddle: varchar("label_middle", { length: 50 }).notNull(),
  labelRight: varchar("label_right", { length: 50 }).notNull(),
  // 平文の hostToken は保存せず、SHA-256 hex (64文字) を保存する
  hostTokenHash: varchar("host_token", { length: 64 }).notNull(),
  isRightOpen: boolean("is_right_open").notNull().default(true),
  createdAt: datetime("created_at", { mode: "date" }).notNull(),
});

export const items = mysqlTable(
  "items",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    roomId: varchar("room_id", { length: 36 })
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    slot: mysqlEnum("slot", ["left", "middle", "right"]).notNull(),
    text: text("text").notNull(),
    isDrawn: boolean("is_drawn").notNull().default(false),
    drawnAt: datetime("drawn_at", { mode: "date" }),
    createdAt: datetime("created_at", { mode: "date" }).notNull(),
  },
  (table) => [index("items_room_slot_drawn_idx").on(table.roomId, table.slot, table.isDrawn)],
);

export const draws = mysqlTable(
  "draws",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    roomId: varchar("room_id", { length: 36 })
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    participantName: varchar("participant_name", { length: 100 }).notNull(),
    leftItemId: varchar("left_item_id", { length: 36 }).references(() => items.id),
    middleItemId: varchar("middle_item_id", { length: 36 }).references(() => items.id),
    rightItemId: varchar("right_item_id", { length: 36 }).references(() => items.id),
    completedAt: datetime("completed_at", { mode: "date" }),
    createdAt: datetime("created_at", { mode: "date" }).notNull(),
  },
  (table) => [
    index("draws_room_completed_idx").on(table.roomId, table.completedAt),
  ],
);

export type RoomRow = typeof rooms.$inferSelect;
export type ItemRow = typeof items.$inferSelect;
export type DrawRow = typeof draws.$inferSelect;
