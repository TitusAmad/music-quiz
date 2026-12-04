import { Navigate } from "react-router-dom";
import { useAuth } from "../app/useAuth";
import AuthLayout from "../components/auth/AuthLayout";
import ResetPasswordForm from "../features/auth/ResetPasswordForm";

export default function ResetPasswordPage() {
  const { session, loading, isPasswordRecovery } = useAuth();

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0D0D14] flex items-center justify-center">
        <p className="text-purple-400">Chargement...</p>
      </main>
    );
  }

  if (!session || !isPasswordRecovery) {
    return <Navigate to="/forgot-password" replace />;
  }

  return (
    <AuthLayout
      title="Nouveau mot de passe"
      subtitle="Choisis un nouveau mot de passe pour ton compte Music Quiz."
    >
      <ResetPasswordForm />
    </AuthLayout>
  );
}
