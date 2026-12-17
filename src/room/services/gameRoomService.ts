import { supabase } from "../../lib/supabase";

import type { GameRoom, GameRoomPlayerWithProfile } from "../types/gameRoom";

import type { GameConfig } from "../../features/game-setup/types/gameConfig";

type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json | undefined };

interface GameRoomPlayerQueryResult {
  id: string;
  room_id: string;
  profile_id: string;
  role: GameRoomPlayerWithProfile["role"];
  joined_at: string;
  profiles: {
    username: string;
  } | null;
}

export const gameRoomService = {
  /**
   * Create a new room.
   */
  async createRoom(): Promise<string> {
    const { data, error } = await supabase.rpc("create_game_room");

    if (error) throw error;

    return data as string;
  },

  /**
   * Join an existing room using its code.
   */
  async joinRoom(code: string): Promise<string> {
    const { data, error } = await supabase.rpc("join_game_room", {
      p_code: code.trim().toUpperCase(),
    });

    if (error) throw error;

    return data as string;
  },

  /**
   * Leave a room.
   */
  async leaveRoom(roomId: string): Promise<void> {
    const { error } = await supabase.rpc("leave_game_room", {
      p_room_id: roomId,
    });

    if (error) throw error;
  },

  /**
   * Get room information.
   */
  async getRoom(roomId: string): Promise<GameRoom> {
    const { data, error } = await supabase
      .from("game_rooms")
      .select("*")
      .eq("id", roomId)
      .single();

    if (error) throw error;

    return data as GameRoom;
  },

  /**
   * Get room participants.
   */
  async getPlayers(roomId: string): Promise<GameRoomPlayerWithProfile[]> {
    const { data, error } = await supabase
      .from("game_room_players")
      .select(
        `
        id,
        room_id,
        profile_id,
        role,
        joined_at,
        profiles (
          username
        )
      `,
      )
      .eq("room_id", roomId)
      .order("joined_at", { ascending: true });

    if (error) throw error;

    const players = (data ?? []) as unknown as GameRoomPlayerQueryResult[];

    return players.map((player) => {
      if (!player.profiles) {
        throw new Error(`Profile not found for player ${player.profile_id}`);
      }

      return {
        id: player.id,
        room_id: player.room_id,
        profile_id: player.profile_id,
        role: player.role,
        joined_at: player.joined_at,
        username: player.profiles.username,
      };
    });
  },

  /**
   * Start game configuration.
   */
  async startConfiguration(roomId: string): Promise<void> {
    const { error } = await supabase.rpc("start_game_room_configuration", {
      p_room_id: roomId,
    });

    if (error) throw error;
  },

  /**
   * Save multiplayer game configuration.
   */
  async saveRoomConfig(roomId: string, config: GameConfig): Promise<void> {
    const { error } = await supabase.rpc("save_game_room_config", {
      p_room_id: roomId,
      p_config: config as unknown as Json,
    });

    if (error) throw error;
  },

  /**
   * Start a configured multiplayer game.
   */
  async startGame(roomId: string): Promise<void> {
    const { error } = await supabase.rpc("start_game_room", {
      p_room_id: roomId,
    });

    if (error) throw error;
  },
};
