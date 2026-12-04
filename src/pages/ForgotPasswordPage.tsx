import AuthLayout from "../components/auth/AuthLayout";
import ForgotPasswordForm from "../features/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      title="Mot de passe oublié ?"
      subtitle="Indique ton adresse email pour recevoir un lien de réinitialisation."
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
