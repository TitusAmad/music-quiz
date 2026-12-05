import { useAuth } from "../../../app/useAuth";

export default function WelcomeSection() {
  const { profile } = useAuth();

  return (
    <section className="mb-10">
      <p className="text-purple-400 font-medium mb-2">
        YOUR MUSIC JOURNEY STARTS HERE
      </p>

      <h2 className="text-3xl md:text-4xl font-bold text-white">
        Bonjour, {profile?.username || "Player"} 👋
      </h2>

      <p className="text-gray-400 mt-3 text-lg">
        Prêt à tester tes connaissances musicales ?
      </p>
    </section>
  );
}
