import { useNavigate } from "react-router-dom";

import GameSetupForm from "../features/game-setup/components/GameSetupForm";
import type { GameConfig } from "../features/game-setup/types/gameConfig";

export default function SoloSetupPage() {
  const navigate = useNavigate();

  function handleStartGame(config: GameConfig) {
    navigate("/solo/play", { state: { config } });
  }

  return (
    <main className="min-h-screen bg-[#0D0D14] text-white px-4 py-12">
      <div className="max-w-4xl mx-auto mb-8">
        <button
          onClick={() => navigate("/dashboard")}
          className="text-gray-400 hover:text-white transition"
        >
          ← Retour au dashboard
        </button>
      </div>

      <GameSetupForm mode="solo" onSubmit={handleStartGame} />
    </main>
  );
}
