import { useCallback, useEffect, useRef, useState } from "react";

import { gameRoomService } from "../services/gameRoomService";

import type { GameRoom, GameRoomPlayerWithProfile } from "../types/gameRoom";

interface UseGameRoomProps {
  roomId: string | null;
  broadcastVersion: number;
  connectionVersion: number;
}

interface GameRoomState {
  roomId: string;
  room: GameRoom | null;
  players: GameRoomPlayerWithProfile[];
  isLoading: boolean;
  error: string | null;
}

export function useGameRoom({
  roomId,
  broadcastVersion,
  connectionVersion,
}: UseGameRoomProps) {
  const [state, setState] = useState<GameRoomState | null>(null);

  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    if (!roomId) return;

    const currentRequestId = ++requestId.current;

    try {
      const [roomData, playersData] = await Promise.all([
        gameRoomService.getRoom(roomId),
        gameRoomService.getPlayers(roomId),
      ]);

      if (currentRequestId !== requestId.current) return;

      setState({
        roomId,
        room: roomData,
        players: playersData,
        isLoading: false,
        error: null,
      });
    } catch (error) {
      if (currentRequestId !== requestId.current) return;

      console.error("Game room loading error:", error);

      setState({
        roomId,
        room: null,
        players: [],
        isLoading: false,
        error:
          error instanceof Error ? error.message : "Unable to load game room.",
      });
    }
  }, [roomId]);

  /**
   * Load room and synchronize realtime updates.
   */
  useEffect(() => {
    if (!roomId) return;

    let cancelled = false;

    const loadRoom = async () => {
      const currentRequestId = ++requestId.current;

      try {
        const [roomData, playersData] = await Promise.all([
          gameRoomService.getRoom(roomId),
          gameRoomService.getPlayers(roomId),
        ]);

        if (cancelled || currentRequestId !== requestId.current) {
          return;
        }

        setState({
          roomId,
          room: roomData,
          players: playersData,
          isLoading: false,
          error: null,
        });
      } catch (error) {
        if (cancelled || currentRequestId !== requestId.current) {
          return;
        }

        setState({
          roomId,
          room: null,
          players: [],
          isLoading: false,
          error:
            error instanceof Error
              ? error.message
              : "Unable to load game room.",
        });
      }
    };

    void loadRoom();

    return () => {
      cancelled = true;
      requestId.current += 1;
    };
  }, [roomId, broadcastVersion, connectionVersion]);

  const currentState = state?.roomId === roomId ? state : null;

  return {
    room: currentState?.room ?? null,
    players: currentState?.players ?? [],
    isLoading: roomId !== null && currentState === null,
    error: currentState?.error ?? null,
    refresh,
  };
}
