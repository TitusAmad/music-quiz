import { useMemo, useState, useEffect } from "react";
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

  const [isStartingConfiguration, setIsStartingConfiguration] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);

  const [isStartingGame, setIsStartingGame] = useState(false);
  const [startGameError, setStartGameError] = useState<string | null>(null);

  const presenceUser = useMemo<GameRoomPresence | null>(() => {
    if (!user || !profile) return null;

    return {
      userId: user.id,
      username: profile.username,
      onlineAt: new Date().toISOString(),
    };
  }, [user?.id, profile?.username]);

  const activeRoomId = user && profile ? roomId : null;

  const realtime = useGameRoomRealtime({
    roomId: activeRoomId,
    user: presenceUser,
  });

  const gameRoom = useGameRoom({
    roomId: activeRoomId,
    broadcastVersion: realtime.broadcastVersion,
    connectionVersion: realtime.connectionVersion,
  });

  const presence = useGameRoomPresence({
    players: realtime.presencePlayers,
    isConnected: realtime.isConnected,
  });

  const handleLeaveRoom = async () => {
    try {
      await gameRoomService.leaveRoom(roomId);
      navigate("/game-room");
    } catch (error) {
      console.error("Leave room error:", error);
    }
  };

  const handleStartConfiguration = async () => {
    try {
      setIsStartingConfiguration(true);
      setActionError(null);

      await gameRoomService.startConfiguration(roomId);
    } catch (error) {
      console.error("Start configuration error:", error);

      setActionError(
        error instanceof Error
          ? error.message
          : "Unable to start configuration.",
      );

      await gameRoom.refresh();
    } finally {
      setIsStartingConfiguration(false);
    }
  };

  const handleStartGame = async () => {
    if (!isHost || isStartingGame) return;

    try {
      setIsStartingGame(true);
      setStartGameError(null);

      await gameRoomService.startGame(roomId);

      navigate(`/game-room/${roomId}/play`);
    } catch (error) {
      console.error("Start game error:", error);

      setStartGameError(
        error instanceof Error
          ? error.message
          : "Impossible de lancer la partie.",
      );

      await gameRoom.refresh();
    } finally {
      setIsStartingGame(false);
    }
  };

  //Redirection des joueurs vers la partie
  useEffect(() => {
    if (gameRoom.room?.status === "IN_GAME") {
      navigate(`/game-room/${roomId}/play`, { replace: true });
    }
  }, [gameRoom.room?.status, roomId, navigate]);

  // Loading states
  if (authLoading || profileLoading || gameRoom.isLoading) {
    return (
      <main className="min-h-screen bg-[#0D0D14] text-white flex items-center justify-center px-6">
        <div className="text-center">
          <div className="text-4xl mb-4 animate-pulse">🎵</div>
          <p className="text-gray-400">Chargement du salon...</p>
        </div>
      </main>
    );
  }

  // Authentication error
  if (!user || !profile) {
    return (
      <main className="min-h-screen bg-[#0D0D14] text-white flex items-center justify-center px-6">
        <div className="bg-[#171721] border border-white/10 rounded-2xl p-8 max-w-md w-full text-center">
          <div className="text-4xl mb-4">⚠️</div>
          <h2 className="text-xl font-bold mb-3">Profil indisponible</h2>
          <p className="text-gray-400 text-sm mb-6">
            {profileError ?? "Impossible de charger votre profil."}
          </p>
          <button
            onClick={() => navigate("/dashboard")}
            className="text-purple-400 hover:text-purple-300 transition"
          >
            ← Retour au dashboard
          </button>
        </div>
      </main>
    );
  }

  // Room errors
  if (gameRoom.error || !gameRoom.room) {
    return (
      <main className="min-h-screen bg-[#0D0D14] text-white flex items-center justify-center px-6">
        <div className="bg-[#171721] border border-white/10 rounded-2xl p-8 max-w-md w-full text-center">
          <div className="text-4xl mb-4">🚫</div>
          <h2 className="text-xl font-bold mb-3">Salon introuvable</h2>
          <p className="text-gray-400 text-sm mb-6">
            {gameRoom.error ??
              "Ce salon n'existe plus ou n'est plus accessible."}
          </p>
          <button
            onClick={() => navigate("/game-room")}
            className="text-purple-400 hover:text-purple-300 transition"
          >
            ← Retour aux salons
          </button>
        </div>
      </main>
    );
  }

  const room = gameRoom.room;
  const isHost = room.host_id === user.id;

  return (
    <main className="min-h-screen bg-[#0D0D14] text-white">
      <div className="max-w-5xl mx-auto px-6 py-10">
        {/* Back button */}
        <div className="mb-8">
          <button
            onClick={() => navigate("/dashboard")}
            className="text-gray-400 hover:text-white transition"
          >
            ← Retour au dashboard
          </button>
        </div>

        {/* Header */}
        <header className="mb-10">
          <p className="text-purple-400 font-medium text-sm tracking-wider mb-3">
            MULTIPLAYER EXPERIENCE
          </p>

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold mb-3">
                Salle d'attente 🎮
              </h1>

              <p className="text-gray-400">
                Tes amis arrivent ? Prépare-toi à jouer !
              </p>
            </div>

            {/* Connection status */}
            <div className="flex items-center gap-3 bg-[#171721] border border-white/10 rounded-xl px-4 py-3 w-fit">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  presence.isConnected
                    ? "bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.6)]"
                    : "bg-red-400"
                }`}
              />

              <span className="text-sm text-gray-300">
                {presence.isConnected ? "Connecté" : "Déconnecté"}
              </span>
            </div>
          </div>
        </header>

        {/* Room code */}
        <section className="bg-[#171721] border border-purple-500/30 rounded-2xl p-6 md:p-8 mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <p className="text-gray-400 text-sm mb-2">CODE DU SALON</p>

              <h2 className="text-3xl md:text-4xl font-bold tracking-[0.3em] text-purple-400">
                {gameRoom.room.code}
              </h2>

              <p className="text-gray-500 text-xs mt-3">
                Partage ce code avec tes amis pour les inviter.
              </p>
            </div>

            <div className="flex items-center gap-3 bg-purple-500/10 border border-purple-500/20 rounded-xl px-5 py-4">
              <span className="text-3xl">👥</span>

              <div>
                <p className="text-2xl font-bold">
                  {gameRoom.players.length}/8
                </p>
                <p className="text-xs text-gray-400">Participants</p>
              </div>
            </div>
          </div>
        </section>

        {/* Players */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold">Participants</h2>

            <span className="text-sm text-gray-500">
              {presence.playerCount} en ligne
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {gameRoom.players.map((player) => {
              const isOnline = presence.players.some(
                (connectedPlayer) =>
                  connectedPlayer.userId === player.profile_id,
              );

              const isHost = player.role === "HOST";

              return (
                <div
                  key={player.id}
                  className="bg-[#171721] border border-white/10 rounded-2xl p-5 flex items-center justify-between transition-all duration-300 hover:border-purple-500/30"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-2xl">
                      {isHost ? "👑" : "🎧"}
                    </div>

                    <div>
                      <h3 className="font-semibold text-white">
                        {player.username}
                      </h3>

                      <p className="text-xs text-gray-500 mt-1">
                        {isHost ? "Hôte du salon" : "Joueur"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isOnline ? "bg-green-400" : "bg-gray-600"
                      }`}
                    />

                    <span
                      className={`text-xs ${
                        isOnline ? "text-green-400" : "text-gray-500"
                      }`}
                    >
                      {isOnline ? "En ligne" : "Hors ligne"}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Empty player slots */}
            {Array.from({
              length: Math.max(0, 8 - gameRoom.players.length),
            }).map((_, index) => (
              <div
                key={`empty-${index}`}
                className="bg-[#171721]/40 border border-dashed border-white/10 rounded-2xl p-5 flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-xl text-gray-600">
                  +
                </div>

                <div>
                  <p className="text-gray-500 text-sm">
                    En attente d'un joueur...
                  </p>
                  <p className="text-gray-600 text-xs mt-1">Place disponible</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Room status */}
        <section className="bg-[#171721] border border-white/10 rounded-2xl p-6 text-center mb-8">
          {gameRoom.room.status === "WAITING" && (
            <>
              <div className="text-3xl mb-3 animate-pulse">🎵</div>

              <h3 className="font-bold text-lg mb-2">
                En attente des autres joueurs...
              </h3>

              <p className="text-gray-400 text-sm mb-6">
                Partage ton code et rassemble tes amis avant de commencer !
              </p>

              {isHost && (
                <button
                  onClick={handleStartConfiguration}
                  disabled={isStartingConfiguration}
                  className="px-8 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 font-semibold transition"
                >
                  {isStartingConfiguration
                    ? "Préparation..."
                    : "Paramétrer la partie"}
                </button>
              )}
            </>
          )}

          {gameRoom.room.status === "CONFIGURING" && (
            <>
              {gameRoom.room.game_config ? (
                <>
                  <div className="text-3xl mb-3">✅</div>

                  <h3 className="font-bold text-lg mb-2">
                    {isHost
                      ? "Ta configuration est prête !"
                      : "L'hôte a terminé la configuration !"}
                  </h3>

                  <p className="text-gray-400 text-sm mb-6">
                    {isHost
                      ? "Tous les paramètres sont enregistrés. Tu peux lancer la partie."
                      : "La partie va bientôt commencer. Merci de patienter."}
                  </p>

                  {isHost && (
                    <button
                      onClick={handleStartGame}
                      disabled={isStartingGame}
                      className="px-8 py-3 rounded-xl bg-green-600 hover:bg-green-500 disabled:opacity-50 font-semibold transition"
                    >
                      {isStartingGame ? "Lancement..." : "🚀 Lancer la partie"}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div className="text-3xl mb-3">⚙️</div>

                  <h3 className="font-bold text-lg mb-2">
                    {isHost
                      ? "Tu paramètres la partie"
                      : "L'hôte configure la partie..."}
                  </h3>

                  <p className="text-gray-400 text-sm">
                    {isHost
                      ? "Prépare les paramètres de ta prochaine partie."
                      : "Merci de patienter pendant la préparation de la partie."}
                  </p>
                </>
              )}
            </>
          )}

          {gameRoom.room.status === "IN_GAME" && (
            <>
              <div className="text-3xl mb-3">🎮</div>

              <h3 className="font-bold text-lg mb-2">La partie a commencé !</h3>

              <p className="text-gray-400 text-sm">
                Préparation de la partie en cours...
              </p>
            </>
          )}

          {actionError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-red-500/10 text-red-400 text-sm"
            >
              {actionError}
            </div>
          )}

          {/* Realtime error */}
          {realtime.error && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
            >
              ⚠️ Erreur Realtime : {realtime.error}
            </div>
          )}

          {startGameError && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
            >
              {startGameError}
            </div>
          )}
        </section>

        {/* Footer actions */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-gray-500 text-sm">🎧 Que le meilleur gagne !</p>

          <button
            onClick={handleLeaveRoom}
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50 font-semibold transition-all duration-200"
          >
            Quitter le salon
          </button>
        </footer>
      </div>
    </main>
  );
}
