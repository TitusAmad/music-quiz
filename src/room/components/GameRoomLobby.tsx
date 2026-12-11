import { useMemo } from "react";

import { useNavigate } from "react-router-dom";

import { useAuth } from "../../app/useAuth";

import { useGameRoom } from "../hooks/useGameRoom";
import { useGameRoomPresence } from "../hooks/useGameRoomPresence";
import { useGameRoomRealtime } from "../hooks/useGameRoomRealtime";

import type { GameRoomPresence } from "../types/gameRoom";

import { gameRoomService } from "../services/gameRoomService";

interface GameRoomLobbyProps {
  roomId: string;
}

export function GameRoomLobby({ roomId }: GameRoomLobbyProps) {
  const {
    user,
    profile,
    loading: authLoading,
    profileLoading,
    profileError,
  } = useAuth();

  const navigate = useNavigate();

  // Build the presence identity from the authenticated user.
  const presenceUser = useMemo<GameRoomPresence | null>(() => {
    if (!user || !profile) return null;

    return {
      userId: user.id,
      username: profile.username,
      onlineAt: new Date().toISOString(),
    };
  }, [user?.id, profile?.username]);

  // Do not connect before authentication and profile loading are complete.
  const activeRoomId = user && profile ? roomId : null;

  // Shared Realtime channel.
  const realtime = useGameRoomRealtime({
    roomId: activeRoomId,
    user: presenceUser,
  });

  // Persistent room data.
  const gameRoom = useGameRoom({
    roomId: activeRoomId,
    broadcastVersion: realtime.broadcastVersion,
    connectionVersion: realtime.connectionVersion,
  });

  // Connected players.
  const presence = useGameRoomPresence({
    players: realtime.presencePlayers,
    isConnected: realtime.isConnected,
  });

  if (authLoading || profileLoading) {
    return <p>Chargement de votre profil...</p>;
  }

  if (!user || !profile) {
    return <p>{profileError ?? "Impossible de charger votre profil."}</p>;
  }

  if (gameRoom.isLoading) {
    return <p>Chargement du salon...</p>;
  }

  if (gameRoom.error) {
    return <p>Erreur : {gameRoom.error}</p>;
  }

  if (!gameRoom.room) {
    return <p>Salon introuvable.</p>;
  }

  return (
    <main>
      <header>
        <h1>Salon {gameRoom.room.code}</h1>
        <p>Statut : {gameRoom.room.status}</p>
        <p>
          Connexion Realtime :{" "}
          {presence.isConnected ? "Connecté" : "Déconnecté"}
        </p>
      </header>

      <section>
        <h2>Participants ({gameRoom.players.length}/8)</h2>

        {gameRoom.players.map((player) => {
          const isOnline = presence.players.some(
            (connectedPlayer) => connectedPlayer.userId === player.profile_id,
          );

          return (
            <div key={player.id}>
              <span>{player.username}</span>
              <span>{player.role === "HOST" ? "Hôte" : "Joueur"}</span>
              <span>{isOnline ? "En ligne" : "Hors ligne"}</span>
            </div>
          );
        })}
      </section>

      <footer>
        <p>Joueurs connectés : {presence.playerCount}</p>
      </footer>

      <button
        onClick={async () => {
          try {
            await gameRoomService.leaveRoom(roomId);

            navigate("/game-room");
          } catch (error) {
            console.error("Leave room error:", error);
          }
        }}
      >
        Quitter le salon
      </button>

      {realtime.error && (
        <p style={{ color: "red" }}>Erreur Realtime : {realtime.error}</p>
      )}
    </main>
  );
}
