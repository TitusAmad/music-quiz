import AuthLayout from "../components/auth/AuthLayout";
import RegisterForm from "../features/auth/RegisterForm";

export default function RegisterPage() {
  return (
    <AuthLayout
      title="Rejoins le jeu !"
      subtitle="Crée ton compte et montre tes connaissances musicales."
    >
      <RegisterForm />
    </AuthLayout>
  );
}
