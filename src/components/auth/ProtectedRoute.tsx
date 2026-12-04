import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../app/useAuth";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0D0D14] flex items-center justify-center">
        <div className="text-purple-400 text-lg font-medium">Chargement...</div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
