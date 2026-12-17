import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../app/useAuth";

import GamePage from "./GamePage";
import type { GameConfig } from "../features/game-setup/types/gameConfig";
import type { GamePlayerInput } from "../features/game/types/game";
interface SoloPlayLocationState {
  config?: GameConfig;
}

export default function SoloPlayPage() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const config = (location.state as SoloPlayLocationState | null)?.config;

  // Accès direct ou rafraîchissement : pas de config, retour au formulaire
  if (!config) {
    return <Navigate to="/setup" replace />;
  }

  // Attendre que l'authentification soit disponible
  if (!user || !profile) {
    return <Navigate to="/login" replace />;
  }

  const players: GamePlayerInput[] = [
    {
      playerId: user.id,
      username: profile.username,
    },
  ];

  return (
    <main className="min-h-screen bg-[#0D0D14] text-white px-4 py-12">
      <div className="max-w-4xl mx-auto mb-8">
        <button
          onClick={() => navigate("/setup")}
          className="text-gray-400 hover:text-white transition"
        >
          ← Modifier les paramètres
        </button>
      </div>

      <GamePage config={config} players={players} currentPlayerId={user.id} />
    </main>
  );
}
