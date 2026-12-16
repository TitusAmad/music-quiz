import type { GameConfig } from "../../features/game-setup/types/gameConfig";

export type GameRoomStatus = "WAITING" | "CONFIGURING" | "IN_GAME" | "CLOSED";

export type GameRoomRole = "HOST" | "PLAYER";

export interface GameRoom {
  id: string;
  code: string;
  host_id: string;
  status: GameRoomStatus;
  is_locked: boolean;
  game_config: GameConfig | null;
  created_at: string;
  last_activity_at: string;
}

export interface GameRoomPlayer {
  id: string;
  room_id: string;
  profile_id: string;
  role: GameRoomRole;
  joined_at: string;
}

export interface GameRoomPlayerWithProfile extends GameRoomPlayer {
  username: string;
}

export interface GameRoomPresence {
  userId: string;
  username: string;
  onlineAt: string;
}

export type GameRoomRealtimeEvent = "INSERT" | "UPDATE" | "DELETE";
