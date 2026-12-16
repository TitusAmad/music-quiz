import { Navigate, useNavigate, useParams } from "react-router-dom";

import { useAuth } from "../app/useAuth";
import { useGameRoom } from "../room/hooks/useGameRoom";
import { useGameRoomRealtime } from "../room/hooks/useGameRoomRealtime";

import type { GameRoomPresence } from "../room/types/gameRoom";

import GameSetupForm from "../features/game-setup/components/GameSetupForm";
import type { GameConfig } from "../features/game-setup/types/gameConfig";

import { useMemo, useState } from "react";

import { gameRoomService } from "../room/services/gameRoomService";

export default function MultiplayerSetupPage() {
  const navigate = useNavigate();

  const { roomId } = useParams<{ roomId: string }>();

  const { user, profile, loading: authLoading, profileLoading } = useAuth();

  const presenceUser = useMemo<GameRoomPresence | null>(() => {
    if (!user || !profile) return null;

    return {
      userId: user.id,
      username: profile.username,
      onlineAt: new Date().toISOString(),
    };
  }, [user?.id, profile?.username]);

  const realtime = useGameRoomRealtime({
    roomId: roomId ?? null,
    user: presenceUser,
  });

  const gameRoom = useGameRoom({
    roomId: roomId ?? null,
    broadcastVersion: realtime.broadcastVersion,
    connectionVersion: realtime.connectionVersion,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function handleStartGame(config: GameConfig) {
    if (!roomId || isSaving) return;

    try {
      setIsSaving(true);
      setSaveError(null);

      await gameRoomService.saveRoomConfig(roomId, config);

      console.log("Configuration enregistrée !");
    } catch (error) {
      console.error("Configuration saving error:", error);

      setSaveError(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer la configuration.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  // Loading
  if (authLoading || profileLoading || gameRoom.isLoading) {
    return (
      <main className="min-h-screen bg-[#0D0D14] text-white flex items-center justify-center">
        <p className="text-gray-400">Chargement de la configuration...</p>
      </main>
    );
  }

  // Utilisateur non authentifié
  if (!user || !profile) {
    return <Navigate to="/login" replace />;
  }

  // Salon introuvable
  if (!roomId || gameRoom.error || !gameRoom.room) {
    return <Navigate to="/game-room" replace />;
  }

  // Mauvais statut
  if (gameRoom.room.status !== "CONFIGURING") {
    return <Navigate to={`/game-room/${roomId}`} replace />;
  }

  // Vérification du rôle
  const isHost = gameRoom.room.host_id === user.id;

  if (!isHost) {
    return <Navigate to={`/game-room/${roomId}`} replace />;
  }

  return (
    <main className="min-h-screen bg-[#0D0D14] text-white px-4 py-12">
      <div className="max-w-4xl mx-auto mb-8">
        <button
          onClick={() => navigate(`/game-room/${roomId}`)}
          className="text-gray-400 hover:text-white transition"
        >
          ← Retour au salon
        </button>
      </div>

      {saveError && (
        <div
          role="alert"
          className="max-w-2xl mx-auto mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400"
        >
          {saveError}
        </div>
      )}

      <GameSetupForm mode="multiplayer" onSubmit={handleStartGame} />

      {isSaving && (
        <p className="text-center text-gray-400 mt-4">
          Enregistrement de la configuration...
        </p>
      )}
    </main>
  );
}
