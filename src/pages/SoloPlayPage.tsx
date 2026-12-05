import { Navigate, useLocation, useNavigate } from "react-router-dom";

import GamePage from "./GamePage";
import type { GameConfig } from "../features/game-setup/types/gameConfig";

interface SoloPlayLocationState {
  config?: GameConfig;
}

export default function SoloPlayPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const config = (location.state as SoloPlayLocationState | null)?.config;

  // Accès direct ou rafraîchissement : pas de config, retour au formulaire
  if (!config) {
    return <Navigate to="/solo/setup" replace />;
  }

  return (
    <main className="min-h-screen bg-[#0D0D14] text-white px-4 py-12">
      <div className="max-w-4xl mx-auto mb-8">
        <button
          onClick={() => navigate("/solo/setup")}
          className="text-gray-400 hover:text-white transition"
        >
          ← Modifier les paramètres
        </button>
      </div>

      <GamePage config={config} />
    </main>
  );
}
