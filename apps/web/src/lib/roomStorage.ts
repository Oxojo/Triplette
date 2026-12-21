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

const STORAGE_KEY = "triplette:past-rooms:v1";
const MAX_STORED_ROOMS = 50;

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isStoredRoom(value: unknown): value is StoredRoom {
  if (!value || typeof value !== "object") return false;
  const room = value as Record<string, unknown>;
  return (
    isString(room.roomId) &&
    isString(room.hostToken) &&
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
    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    const safeA = Number.isNaN(timeA) ? Date.parse(a.savedAt) || 0 : timeA;
    const safeB = Number.isNaN(timeB) ? Date.parse(b.savedAt) || 0 : timeB;
    return safeB - safeA;
  });
}

function writeRooms(rooms: StoredRoom[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
  } catch {
    // プライベートモードや容量超過などで localStorage が使えない場合は無視する
  }
}

export function listStoredRooms(): StoredRoom[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortRooms(parsed.filter(isStoredRoom));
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

export function removeStoredRoom(roomId: string): void {
  if (typeof window === "undefined") return;
  writeRooms(listStoredRooms().filter((room) => room.roomId !== roomId));
}
