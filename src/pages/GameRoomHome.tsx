import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { gameRoomService } from "../room/services/gameRoomService";

export default function GameRoomHome() {
  const navigate = useNavigate();

  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateRoom = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const roomId = await gameRoomService.createRoom();

      navigate(`/game-room/${roomId}`);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Impossible de créer le salon.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (code.trim().length !== 6) {
      setError("Le code doit contenir 6 caractères.");
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const roomId = await gameRoomService.joinRoom(code);

      navigate(`/game-room/${roomId}`);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Impossible de rejoindre le salon.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0D0D14] text-white">
      <div className="max-w-5xl mx-auto px-6 py-12">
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
        <header className="mb-12">
          <p className="text-purple-400 font-medium text-sm mb-3 tracking-wider">
            MUSIC IS BETTER TOGETHER
          </p>

          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            Mode Multijoueur 👥
          </h1>

          <p className="text-gray-400 text-lg">
            Défie tes amis et découvre qui possède la meilleure culture
            musicale.
          </p>
        </header>

        {/* Game room options */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Create room */}
          <div className="group bg-[#171721] border border-white/10 rounded-2xl p-7 transition-all duration-300 hover:border-purple-500/50 hover:bg-[#1D1D2A]">
            <div className="w-14 h-14 rounded-xl bg-purple-500/10 flex items-center justify-center text-3xl mb-6">
              🎮
            </div>

            <h2 className="text-xl font-bold mb-3">Créer un salon</h2>

            <p className="text-gray-400 text-sm leading-relaxed mb-8">
              Lance une nouvelle partie et invite tes amis à te rejoindre grâce
              à un code unique.
            </p>

            <button
              onClick={handleCreateRoom}
              disabled={isLoading}
              className="w-full py-3 px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Chargement..." : "Créer un salon →"}
            </button>
          </div>

          {/* Join room */}
          <div className="group bg-[#171721] border border-white/10 rounded-2xl p-7 transition-all duration-300 hover:border-purple-500/50 hover:bg-[#1D1D2A]">
            <div className="w-14 h-14 rounded-xl bg-purple-500/10 flex items-center justify-center text-3xl mb-6">
              🚀
            </div>

            <h2 className="text-xl font-bold mb-3">Rejoindre un salon</h2>

            <p className="text-gray-400 text-sm leading-relaxed mb-6">
              Un ami t'a envoyé un code ? Entre-le ci-dessous pour rejoindre sa
              partie.
            </p>

            <div className="mb-4">
              <input
                type="text"
                placeholder="EX : A8K2P1"
                value={code}
                maxLength={6}
                disabled={isLoading}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                className="w-full bg-[#0D0D14] border border-white/10 rounded-xl px-4 py-3 text-white text-center text-lg font-bold tracking-[0.3em] placeholder:text-gray-600 placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:border-purple-500 transition-colors disabled:opacity-50"
              />
            </div>

            <button
              onClick={handleJoinRoom}
              disabled={isLoading || code.trim().length !== 6}
              className="w-full py-3 px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isLoading ? "Chargement..." : "Rejoindre le salon →"}
            </button>
          </div>
        </section>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="mt-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-3"
          >
            <span>⚠️</span>
            <p>{error}</p>
          </div>
        )}

        {/* Footer info */}
        <section className="mt-12 text-center">
          <p className="text-gray-500 text-sm">
            🎵 Prépare tes playlists, rassemble tes amis et que le meilleur
            gagne !
          </p>
        </section>
      </div>
    </main>
  );
}
