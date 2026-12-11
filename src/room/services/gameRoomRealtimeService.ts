import { supabase } from "../../lib/supabase";

import type { RealtimeChannel } from "@supabase/supabase-js";

import type { GameRoomPresence } from "../types/gameRoom";

export const gameRoomRealtimeService = {
  /**
   * Create a private room channel.
   */
  createChannel(roomId: string, userId: string): RealtimeChannel {
    return supabase.channel(`room:${roomId}`, {
      config: {
        private: true,
        presence: {
          key: userId,
        },
      },
    });
  },

  /**
   * Subscribe to room events.
   */
  subscribeToRoomEvents(
    channel: RealtimeChannel,
    callback: (payload: unknown) => void,
  ): RealtimeChannel {
    channel
      .on("broadcast", { event: "INSERT" }, callback)
      .on("broadcast", { event: "UPDATE" }, callback)
      .on("broadcast", { event: "DELETE" }, callback);

    return channel;
  },

  /**
   * Track current user presence.
   */
  async trackPresence(
    channel: RealtimeChannel,
    user: GameRoomPresence,
  ): Promise<void> {
    const status = await channel.track({
      userId: user.userId,
      username: user.username,
      onlineAt: user.onlineAt,
    });

    console.log("[Presence] Track status:", status);

    if (status !== "ok") {
      throw new Error(`Unable to track presence: ${status}`);
    }
  },

  /**
   * Subscribe to presence updates.
   */
  subscribeToPresence(
    channel: RealtimeChannel,
    callback: (players: GameRoomPresence[]) => void,
  ): RealtimeChannel {
    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState<GameRoomPresence>();

      const players = Object.values(state)
        .flat()
        .filter((player) => Boolean(player.userId));

      callback(players);
    });

    return channel;
  },

  /**
   * Remove channel.
   */
  async disconnect(channel: RealtimeChannel): Promise<void> {
    await supabase.removeChannel(channel);
  },
};
