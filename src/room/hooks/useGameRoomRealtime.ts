import { useEffect, useMemo, useState } from "react";

import { gameRoomRealtimeService } from "../services/gameRoomRealtimeService";

import type { GameRoomPresence } from "../types/gameRoom";

interface UseGameRoomRealtimeProps {
  roomId: string | null;
  user: GameRoomPresence | null;
}

interface PresenceState {
  key: string;
  players: GameRoomPresence[];
}

interface ConnectionState {
  key: string;
  connected: boolean;
}

interface RealtimeErrorState {
  key: string;
  message: string;
}

export function useGameRoomRealtime({
  roomId,
  user,
}: UseGameRoomRealtimeProps) {
  const [broadcastVersion, setBroadcastVersion] = useState(0);

  const [connectionVersion, setConnectionVersion] = useState(0);

  const [presenceState, setPresenceState] = useState<PresenceState | null>(
    null,
  );

  const [connectionState, setConnectionState] =
    useState<ConnectionState | null>(null);

  const [realtimeError, setRealtimeError] = useState<RealtimeErrorState | null>(
    null,
  );

  // Extract primitive dependencies.
  const userId = user?.userId;
  const username = user?.username;

  // Keep the connection timestamp stable for this room/user pair.
  const onlineAt = useMemo(() => new Date().toISOString(), [roomId, userId]);

  const connectionKey = roomId && userId ? `${roomId}:${userId}` : null;

  useEffect(() => {
    if (!roomId || !userId || !username) {
      return;
    }

    let cancelled = false;

    const presenceUser: GameRoomPresence = {
      userId,
      username,
      onlineAt,
    };

    const channel = gameRoomRealtimeService.createChannel(roomId, userId);

    // Listen to room database events.
    gameRoomRealtimeService.subscribeToRoomEvents(channel, () => {
      if (!cancelled) {
        setBroadcastVersion((version) => version + 1);
      }
    });

    // Listen to connected players.
    gameRoomRealtimeService.subscribeToPresence(channel, (connectedPlayers) => {
      if (cancelled) return;

      const uniquePlayers = Array.from(
        new Map(
          connectedPlayers.map((player) => [player.userId, player]),
        ).values(),
      );

      setPresenceState({
        key: `${roomId}:${userId}`,
        players: uniquePlayers,
      });
    });

    // Subscribe only once to the shared channel.
    channel.subscribe(async (status, error) => {
      console.log("[Realtime] Status:", status);

      if (error) {
        console.error("[Realtime] Subscription error:", error);
      }

      if (cancelled) return;

      if (status === "SUBSCRIBED") {
        console.log("[Realtime] Channel successfully connected");

        setConnectionState({
          key: `${roomId}:${userId}`,
          connected: true,
        });

        setRealtimeError(null);

        setConnectionVersion((version) => version + 1);

        try {
          await gameRoomRealtimeService.trackPresence(channel, presenceUser);

          console.log("[Presence] Tracking successfully started");
        } catch (error) {
          if (!cancelled) {
            console.error("[Presence] Tracking error:", error);

            setRealtimeError({
              key: `${roomId}:${userId}`,
              message:
                error instanceof Error
                  ? error.message
                  : "Unable to track presence.",
            });
          }
        }
      } else if (
        status === "CHANNEL_ERROR" ||
        status === "TIMED_OUT" ||
        status === "CLOSED"
      ) {
        console.error("[Realtime] Connection failed:", status);

        setConnectionState({
          key: `${roomId}:${userId}`,
          connected: false,
        });
      }
    });

    return () => {
      cancelled = true;

      void gameRoomRealtimeService.disconnect(channel);
    };
  }, [roomId, userId, username, onlineAt]);

  const players =
    connectionKey && presenceState?.key === connectionKey
      ? presenceState.players
      : [];

  const isConnected =
    connectionKey !== null &&
    connectionState?.key === connectionKey &&
    connectionState.connected;

  const error =
    connectionKey && realtimeError?.key === connectionKey
      ? realtimeError.message
      : null;

  return {
    broadcastVersion,
    connectionVersion,
    presencePlayers: players,
    playerCount: players.length,
    isConnected,
    error,
  };
}
