import { z } from "zod";

export const SLOTS = ["left", "middle", "right"] as const;
export const slotSchema = z.enum(SLOTS);
export type Slot = z.infer<typeof slotSchema>;

export const editableSlotSchema = z.enum(["left", "middle"]);
export type EditableSlot = z.infer<typeof editableSlotSchema>;

const trimmedLabel = z.string().trim().min(1, "1〜50文字で入力してください").max(50, "1〜50文字で入力してください");
const trimmedText = z.string().trim().min(1, "1〜200文字で入力してください").max(200, "1〜200文字で入力してください");

export const createRoomSchema = z.object({
  name: z.string().trim().max(100, "100文字以内で入力してください").optional().default(""),
  labelLeft: trimmedLabel,
  labelMiddle: trimmedLabel,
  labelRight: trimmedLabel,
});
export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export const addRightItemSchema = z.object({
  text: trimmedText,
});
export type AddRightItemInput = z.infer<typeof addRightItemSchema>;

export const addItemSchema = z.object({
  slot: editableSlotSchema,
  text: trimmedText,
});
export type AddItemInput = z.infer<typeof addItemSchema>;

export const rightStatusSchema = z.object({
  isRightOpen: z.boolean(),
});
export type RightStatusInput = z.infer<typeof rightStatusSchema>;

export const drawStartSchema = z.object({
  participantName: z
    .string()
    .trim()
    .min(1, "参加者名を入力してください")
    .max(100, "100文字以内で入力してください"),
});
export type DrawStartInput = z.infer<typeof drawStartSchema>;

export const spinSchema = z.object({
  slot: slotSchema,
});
export type SpinInput = z.infer<typeof spinSchema>;

export interface RoomPublic {
  roomId: string;
  name: string;
  labelRight: string;
  isRightOpen: boolean;
}

export interface RoomHost {
  id: string;
  name: string;
  labelLeft: string;
  labelMiddle: string;
  labelRight: string;
  isRightOpen: boolean;
  createdAt: string;
}

export interface SlotCount {
  remaining: number;
  total: number;
}

export type RoomCounts = Record<Slot, SlotCount>;

export interface ActiveDraw {
  id: string;
  participantName: string;
  leftText: string | null;
  middleText: string | null;
  rightText: string | null;
  createdAt: string;
}

export interface HistoryEntry {
  id: string;
  participantName: string;
  leftText: string;
  middleText: string;
  rightText: string;
  completedAt: string;
}

export interface CreateRoomResponse {
  roomId: string;
  hostToken: string;
}

export interface HostStateResponse {
  room: RoomHost;
  counts: RoomCounts;
  activeDraw: ActiveDraw | null;
  history: HistoryEntry[];
}

export interface AddItemResponse {
  ok: true;
  counts: RoomCounts;
}

export interface RightStatusResponse {
  isRightOpen: boolean;
}

export interface DrawStartResponse {
  activeDraw: ActiveDraw;
}

export interface SpinResponse {
  slot: Slot;
  text: string;
  remainingCount: number;
  activeDraw: ActiveDraw;
  completedDraw?: HistoryEntry;
}

export interface ApiErrorResponse {
  error: string;
  issues?: Array<{ path: string; message: string }>;
}
