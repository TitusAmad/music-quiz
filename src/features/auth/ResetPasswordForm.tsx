import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { updatePassword } from "./authService";

export default function ResetPasswordForm() {
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");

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

      console.log("[RESET] Début de la modification du mot de passe");

      const result = await updatePassword(password);

      console.log("[RESET] Réponse Supabase :", result);

      console.log("[RESET] Modification réussie");

      setSuccess(true);

      console.log("[RESET] Success activé");
    } catch (err) {
      console.error("[RESET] Erreur :", err);

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le mot de passe.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="text-center space-y-5">
        <div className="mx-auto w-16 h-16 rounded-full bg-purple-500/10 flex items-center justify-center">
          <span className="text-3xl">✓</span>
        </div>

        <h2 className="text-xl font-semibold">Mot de passe modifié !</h2>

        <p className="text-gray-400 text-sm">
          Ton nouveau mot de passe a bien été enregistré.
        </p>

        <button
          type="button"
          onClick={() => navigate("/dashboard", { replace: true })}
          className="w-full bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-lg py-3 transition"
        >
          Continuer vers Music Quiz
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="password"
          className="block text-sm font-medium text-gray-300 mb-2"
        >
          Nouveau mot de passe
        </label>

        <input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="8 caractères minimum"
          className="w-full bg-[#20202C] border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-600 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition"
        />
      </div>

      <div>
        <label
          htmlFor="confirmPassword"
          className="block text-sm font-medium text-gray-300 mb-2"
        >
          Confirmer le nouveau mot de passe
        </label>

        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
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
        {loading ? "Modification..." : "Modifier mon mot de passe"}
      </button>
    </form>
  );
}
