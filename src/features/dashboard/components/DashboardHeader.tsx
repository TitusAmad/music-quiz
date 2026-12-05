import { useAuth } from "../../../app/useAuth";
import { signOut } from "../../auth/authService";
import { useNavigate } from "react-router-dom";

export default function DashboardHeader() {
  const { profile, user } = useAuth();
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
    <header className="w-full border-b border-white/10 bg-[#171721]">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <span className="text-3xl">🎵</span>

          <h1 className="text-xl font-bold text-white">
            Music <span className="text-purple-400">Quiz</span>
          </h1>
        </div>

        {/* User */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:block text-right">
            <p className="text-sm font-medium text-white">
              {profile?.username || user?.email}
            </p>

            <p className="text-xs text-gray-400">Player</p>
          </div>

          <button
            onClick={handleSignOut}
            className="px-4 py-2 rounded-lg border border-white/10
              text-sm text-gray-300 hover:bg-white/5
              hover:text-white transition"
          >
            Se déconnecter
          </button>
        </div>
      </div>
    </header>
  );
}
