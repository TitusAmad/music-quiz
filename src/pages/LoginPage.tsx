import AuthLayout from "../components/auth/AuthLayout";
import LoginForm from "../features/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthLayout
      title="Content de te revoir !"
      subtitle="Connecte-toi et reprends ta place dans le classement."
    >
      <LoginForm />
    </AuthLayout>
  );
}
