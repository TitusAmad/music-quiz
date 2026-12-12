import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { signUp } from "./authService";

export default function RegisterForm() {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const mailConfirmation = false;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess(false);

    const normalizedUsername = username.trim();

    if (normalizedUsername.length < 3 || normalizedUsername.length > 20) {
      setError("Le pseudonyme doit contenir entre 3 et 20 caractères.");
      return;
    }

    if (!/^[A-Za-z0-9_]+$/.test(normalizedUsername)) {
      setError(
        "Le pseudonyme ne peut contenir que des lettres, chiffres et underscores.",
      );
      return;
    }

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    try {
      setLoading(true);

      await signUp(email.trim(), password, normalizedUsername);

      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue lors de l'inscription.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    if (mailConfirmation) {
      return (
        <div className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-purple-500/10 flex items-center justify-center">
            <span className="text-3xl">✉️</span>
          </div>

          <h2 className="text-xl font-semibold">Vérifie ta boîte mail !</h2>

          <p className="text-gray-400 text-sm leading-relaxed">
            Un email de confirmation vient d'être envoyé à{" "}
            <span className="text-purple-400">{email}</span>. Clique sur le lien
            pour activer ton compte.
          </p>

          <Link
            to="/login"
            className="inline-block text-purple-400 hover:text-purple-300 font-medium text-sm"
          >
            Retour à la connexion
          </Link>
        </div>
      );
    } else {
      return (
        <div className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center">
            <span className="text-3xl">🎮</span>
          </div>

          <h2 className="text-xl font-semibold">Ton compte est créé !</h2>

          <p className="text-gray-400 text-sm leading-relaxed">
            Félicitations ! Ton compte a bien été créé. Tu peux dès maintenant
            te connecter et commencer à jouer !
          </p>

          <Link
            to="/login"
            className="inline-block px-6 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium text-sm transition-colors"
          >
            Se connecter et jouer
          </Link>
        </div>
      );
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="username"
          className="block text-sm font-medium text-gray-300 mb-2"
        >
          Pseudonyme
        </label>

        <input
          id="username"
          type="text"
          autoComplete="username"
          required
          minLength={3}
          maxLength={20}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="MusicFan92"
          className="w-full bg-[#20202C] border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-600 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition"
        />

        <p className="text-gray-500 text-xs mt-2">
          3 à 20 caractères : lettres, chiffres et underscores.
        </p>
      </div>

      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-gray-300 mb-2"
        >
          Adresse email
        </label>

        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vous@exemple.com"
          className="w-full bg-[#20202C] border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-600 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="block text-sm font-medium text-gray-300 mb-2"
        >
          Mot de passe
        </label>

        <input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="8 caractères minimum"
          className="w-full bg-[#20202C] border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-600 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition"
        />
      </div>

      <div>
        <label
          htmlFor="confirmPassword"
          className="block text-sm font-medium text-gray-300 mb-2"
        >
          Confirmer le mot de passe
        </label>

        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirmer le mot de passe"
          className="w-full bg-[#20202C] border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-600 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg p-3 text-sm"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg py-3 transition shadow-lg shadow-purple-900/20"
      >
        {loading ? "Création du compte..." : "Créer mon compte"}
      </button>

      <p className="text-center text-sm text-gray-400">
        Déjà un compte ?{" "}
        <Link
          to="/login"
          className="text-purple-400 hover:text-purple-300 font-medium"
        >
          Se connecter
        </Link>
      </p>
    </form>
  );
}
