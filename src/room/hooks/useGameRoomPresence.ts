import type { GameRoomPresence } from "../types/gameRoom";

interface UseGameRoomPresenceProps {
  players: GameRoomPresence[];
  isConnected: boolean;
}

export function useGameRoomPresence({
  players,
  isConnected,
}: UseGameRoomPresenceProps) {
  return {
    players,
    playerCount: players.length,
    isConnected,
  };
}
