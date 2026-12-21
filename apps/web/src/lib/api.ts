import type {
  ActiveDraw,
  AddItemInput,
  AddItemResponse,
  ApiErrorResponse,
  CreateRoomInput,
  CreateRoomResponse,
  DrawStartResponse,
  HistoryEntry,
  HostStateResponse,
  RightStatusResponse,
  RoomCounts,
  RoomPublic,
  Slot,
  SpinResponse,
} from "@triplette/shared";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "通信に失敗しました";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError(0, "サーバーに接続できませんでした");
  }

  if (!response.ok) {
    let message = `エラーが発生しました (${response.status})`;
    try {
      const data = (await response.json()) as Partial<ApiErrorResponse>;
      if (data.error) message = data.error;
    } catch {
      // ignore parse errors
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

function authHeaders(hostToken: string): Record<string, string> {
  return { Authorization: `Bearer ${hostToken}` };
}

export const api = {
  createRoom(input: CreateRoomInput): Promise<CreateRoomResponse> {
    return request("/api/rooms", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  fetchPublicRoom(roomId: string): Promise<RoomPublic> {
    return request(`/api/rooms/${encodeURIComponent(roomId)}/public`);
  },

  addRightItem(roomId: string, text: string): Promise<{ ok: true }> {
    return request(`/api/rooms/${encodeURIComponent(roomId)}/right-items`, {
      method: "POST",
      body: JSON.stringify({ text }),
    });
  },

  fetchHostState(roomId: string, hostToken: string): Promise<HostStateResponse> {
    return request(`/api/rooms/${encodeURIComponent(roomId)}/host`, {
      headers: authHeaders(hostToken),
    });
  },

  addItem(roomId: string, hostToken: string, input: AddItemInput): Promise<AddItemResponse> {
    return request(`/api/rooms/${encodeURIComponent(roomId)}/items`, {
      method: "POST",
      headers: authHeaders(hostToken),
      body: JSON.stringify(input),
    });
  },

  updateRightStatus(
    roomId: string,
    hostToken: string,
    isRightOpen: boolean,
  ): Promise<RightStatusResponse> {
    return request(`/api/rooms/${encodeURIComponent(roomId)}/right-status`, {
      method: "PATCH",
      headers: authHeaders(hostToken),
      body: JSON.stringify({ isRightOpen }),
    });
  },

  startDraw(roomId: string, hostToken: string, participantName: string): Promise<DrawStartResponse> {
    return request(`/api/rooms/${encodeURIComponent(roomId)}/draw/start`, {
      method: "POST",
      headers: authHeaders(hostToken),
      body: JSON.stringify({ participantName }),
    });
  },

  spinDraw(roomId: string, hostToken: string, slot: Slot): Promise<SpinResponse> {
    return request(`/api/rooms/${encodeURIComponent(roomId)}/draw/spin`, {
      method: "POST",
      headers: authHeaders(hostToken),
      body: JSON.stringify({ slot }),
    });
  },
};

export type { ActiveDraw, HistoryEntry, RoomCounts };
