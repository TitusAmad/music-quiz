import { musicService } from "./services/musicService";

async function testGetAllTracks() {
  try {
    console.log("Chargement des morceaux...");

    const tracks = await musicService.getAllTracks();

    console.log("Nombre de morceaux récupérés :", tracks.length);
    console.table(
      tracks.map((track) => ({
        id: track.id,
        title: track.title,
        artists: track.artists.map((artist) => artist.name).join(", "),
        album: track.album?.title,
        genres: track.genres.map((genre) => genre.name).join(", "),
      })),
    );

    console.log("Détail du premier morceau :", tracks[0]);
  } catch (error) {
    console.error("Erreur lors du chargement :", error);
  }
}

testGetAllTracks();
