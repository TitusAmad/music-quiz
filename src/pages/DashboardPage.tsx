import { useNavigate } from "react-router-dom";
import DashboardHeader from "../features/dashboard/components/DashboardHeader";
import WelcomeSection from "../features/dashboard/components/WelcomeSection";
import GameModeCard from "../features/dashboard/components/GameModeCard";
import TestSection from "../features/dashboard/components/TestSection";

export default function DashboardPage() {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen bg-[#0D0D14] text-white">
      <DashboardHeader />

      <div className="max-w-7xl mx-auto px-6 py-10">
        <WelcomeSection />

        {/* Game modes */}
        <section className="mb-12">
          <h2 className="text-xl font-bold mb-6">Choisis ton mode de jeu</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <GameModeCard
              title="Mode Solo"
              description="Teste tes connaissances musicales, améliore ton score et bats tes records personnels."
              icon="🎧"
              available={true}
              onClick={() => navigate("/solo/setup")}
            />

            <GameModeCard
              title="Mode Multijoueur"
              description="Défie tes amis et découvre qui possède la meilleure culture musicale."
              icon="👥"
              available={false}
            />
          </div>
        </section>

        {/* Statistics placeholder */}
        <section className="mb-12">
          <h2 className="text-xl font-bold mb-6">Mes statistiques</h2>

          <p className="text-gray-500 text-sm">
            Tes statistiques apparaîtront ici prochainement.
          </p>
        </section>

        {/* History placeholder */}
        <section>
          <h2 className="text-xl font-bold mb-6">Historique des parties</h2>

          <p className="text-gray-500 text-sm">
            Tu n'as pas encore de partie enregistrée.
          </p>
        </section>

        <TestSection />
      </div>
    </main>
  );
}
