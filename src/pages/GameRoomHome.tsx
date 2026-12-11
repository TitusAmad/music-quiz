import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { gameRoomService } from "../room/services/gameRoomService";

export default function GameRoomHome() {
  const navigate = useNavigate();

  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateRoom = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const roomId = await gameRoomService.createRoom();

      navigate(`/game-room/${roomId}`);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Impossible de créer le salon.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (code.trim().length !== 6) {
      setError("Le code doit contenir 6 caractères.");
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const roomId = await gameRoomService.joinRoom(code);

      navigate(`/game-room/${roomId}`);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Impossible de rejoindre le salon.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main>
      <h1>Mode Multijoueur</h1>

      <p>Joue avec tes amis !</p>

      <section>
        <h2>Créer un salon</h2>

        <button onClick={handleCreateRoom} disabled={isLoading}>
          {isLoading ? "Chargement..." : "Créer un salon"}
        </button>
      </section>

      <section>
        <h2>Rejoindre un salon</h2>

        <input
          type="text"
          placeholder="Code du salon"
          value={code}
          maxLength={6}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
        />

        <button
          onClick={handleJoinRoom}
          disabled={isLoading || code.trim().length !== 6}
        >
          {isLoading ? "Chargement..." : "Rejoindre"}
        </button>
      </section>

      {error && <p role="alert">{error}</p>}
    </main>
  );
}
