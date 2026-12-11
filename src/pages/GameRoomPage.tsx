import { useParams } from "react-router-dom";
import { GameRoomLobby } from "../room/components/GameRoomLobby";

export default function GameRoomPage() {
  const { roomId } = useParams();

  if (!roomId) return null;

  return <GameRoomLobby roomId={roomId} />;
}
