import type { RoomHost } from "@triplette/shared";

export interface StoredRoom {
  roomId: string;
  hostToken: string;
  name: string;
  labelLeft: string;
  labelMiddle: string;
  labelRight: string;
  createdAt: string;
  savedAt: string;
}

export const ROOM_STORAGE_KEY = "triplette:past-rooms:v1";
const MAX_STORED_ROOMS = 50;

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isStoredRoom(value: unknown): value is StoredRoom {
  if (!value || typeof value !== "object") return false;
  const room = value as Record<string, unknown>;
  return (
    isString(room.roomId) &&
    room.roomId.length > 0 &&
    isString(room.hostToken) &&
    room.hostToken.length > 0 &&
    isString(room.name) &&
    isString(room.labelLeft) &&
    isString(room.labelMiddle) &&
    isString(room.labelRight) &&
    isString(room.createdAt) &&
    isString(room.savedAt)
  );
}

function sortRooms(rooms: StoredRoom[]): StoredRoom[] {
  return [...rooms].sort((a, b) => {
    const savedA = Date.parse(a.savedAt);
    const savedB = Date.parse(b.savedAt);
    const safeSavedA = Number.isNaN(savedA) ? 0 : savedA;
    const safeSavedB = Number.isNaN(savedB) ? 0 : savedB;
    if (safeSavedA !== safeSavedB) return safeSavedB - safeSavedA;

    const createdA = Date.parse(a.createdAt);
    const createdB = Date.parse(b.createdAt);
    return (Number.isNaN(createdB) ? 0 : createdB) - (Number.isNaN(createdA) ? 0 : createdA);
  });
}

function dedupeRooms(rooms: StoredRoom[]): StoredRoom[] {
  const byId = new Map<string, StoredRoom>();
  for (const room of rooms) {
    const existing = byId.get(room.roomId);
    if (!existing || Date.parse(room.savedAt) > Date.parse(existing.savedAt)) {
      byId.set(room.roomId, room);
    }
  }
  return [...byId.values()];
}

function writeRooms(rooms: StoredRoom[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify(rooms));
  } catch {
    // プライベートモードや容量超過などで localStorage が使えない場合は無視する
  }
}

export function listStoredRooms(): StoredRoom[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ROOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortRooms(dedupeRooms(parsed.filter(isStoredRoom)));
  } catch {
    return [];
  }
}

export function saveStoredRoom(input: Omit<StoredRoom, "savedAt">): void {
  if (typeof window === "undefined") return;
  const rooms = listStoredRooms();
  const existing = rooms.find((room) => room.roomId === input.roomId);
  const next: StoredRoom = {
    ...existing,
    ...input,
    savedAt: new Date().toISOString(),
  };
  const others = rooms.filter((room) => room.roomId !== input.roomId);
  writeRooms(sortRooms([next, ...others]).slice(0, MAX_STORED_ROOMS));
}

export function rememberHostRoom(room: RoomHost, hostToken: string): void {
  saveStoredRoom({
    roomId: room.id,
    hostToken,
    name: room.name,
    labelLeft: room.labelLeft,
    labelMiddle: room.labelMiddle,
    labelRight: room.labelRight,
    createdAt: room.createdAt,
  });
}

export function removeStoredRoom(roomId: string): void {
  if (typeof window === "undefined") return;
  writeRooms(listStoredRooms().filter((room) => room.roomId !== roomId));
}
