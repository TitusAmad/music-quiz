import { useAuth } from "../app/useAuth";
import { signOut } from "../features/auth/authService";
import { useNavigate } from "react-router-dom";

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Sign out error:", error);
    }
  }

  return (
    <main className="min-h-screen bg-[#0D0D14] text-white flex items-center justify-center px-4">
      <div className="max-w-lg w-full bg-[#171721] border border-white/10 rounded-2xl p-8 text-center shadow-2xl">
        <div className="text-5xl mb-5">🎵</div>

        <h1 className="text-3xl font-bold">
          Welcome to <span className="text-purple-400">Music Quiz</span>
        </h1>

        <p className="text-gray-400 mt-4">Tu es connecté avec :</p>

        <p className="text-purple-400 font-medium mt-2 break-all">
          {user?.email}
        </p>

        <p className="text-gray-500 text-sm mt-6">
          Ton espace joueur sera bientôt disponible !
        </p>

        <button
          onClick={handleSignOut}
          className="mt-8 w-full bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-lg py-3 transition"
        >
          Se déconnecter
        </button>
      </div>
    </main>
  );
}
