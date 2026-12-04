import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { resetPassword } from "./authService";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");

    try {
      setLoading(true);

      await resetPassword(email.trim());

      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue. Réessaie ultérieurement.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="text-center space-y-4">
        <div className="mx-auto w-16 h-16 rounded-full bg-purple-500/10 flex items-center justify-center">
          <span className="text-3xl">✉️</span>
        </div>

        <h2 className="text-xl font-semibold">Vérifie ta boîte mail !</h2>

        <p className="text-gray-400 text-sm leading-relaxed">
          Si un compte correspond à cette adresse, tu recevras un email
          contenant les instructions pour réinitialiser ton mot de passe.
        </p>

        <Link
          to="/login"
          className="inline-block text-purple-400 hover:text-purple-300 font-medium text-sm"
        >
          Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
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
          onChange={(event) => setEmail(event.target.value)}
          placeholder="vous@exemple.com"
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
        {loading ? "Envoi en cours..." : "Envoyer les instructions"}
      </button>

      <p className="text-center text-sm text-gray-400">
        Tu te souviens de ton mot de passe ?{" "}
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
