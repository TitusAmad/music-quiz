import { musicService } from "./services/musicService";

export async function testCatalog() {
  try {
    const genres = await musicService.getAvailableGenres();

    console.log("Genres récupérés :", genres);
    console.log("Nombre de genres :", genres.length);
  } catch (error) {
    console.error("Erreur catalog :", error);
  }
}
