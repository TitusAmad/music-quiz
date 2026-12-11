import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";

const INPUT_FILE = "./data/artists-albums.json";
const OUTPUT_FILE = "./data/deezer-catalog.json";

// ------------------------------------------
// Gestion Timing Requêtes
// -----------------------------------------

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createRateLimiter(maxRequests, windowMs) {
  const timestamps = [];

  return {
    async wait() {
      while (true) {
        const now = Date.now();

        // Supprimer les requêtes sorties de la fenêtre
        while (timestamps.length > 0 && now - timestamps[0] >= windowMs) {
          timestamps.shift();
        }

        // Une place est disponible
        if (timestamps.length < maxRequests) {
          timestamps.push(Date.now());
          return;
        }

        // Attendre la sortie de la plus ancienne requête
        const delay = Math.max(1, windowMs - (now - timestamps[0]));

        await sleep(delay);
      }
    },
  };
}

const rateLimiter = createRateLimiter(50, 5000);

// ------------------------------------------
// Client HTTP Deezer
// ------------------------------------------

const DEEZER_API = "https://api.deezer.com";

const MAX_RETRIES = 4;

async function requestDeezer(path, params = {}) {
  const url = new URL(`${DEEZER_API}/${path}`);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    await rateLimiter.wait();

    let response;

    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      if (attempt === MAX_RETRIES) {
        throw error;
      }

      await sleep(1000 * (attempt + 1));
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      if (attempt === MAX_RETRIES) {
        throw new Error(`Deezer HTTP ${response.status} : ${path}`);
      }

      const retryAfter = Number(response.headers.get("retry-after"));

      const delay =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : 1000 * (attempt + 1);

      await sleep(delay);
      continue;
    }

    if (!response.ok) {
      throw new Error(`Deezer HTTP ${response.status} : ${path}`);
    }

    const result = await response.json();

    if (result.error) {
      throw new Error(`Erreur Deezer : ${JSON.stringify(result.error)}`);
    }

    return result;
  }

  throw new Error(`Échec de la requête : ${path}`);
}

// ------------------------------------------
// Pagination & Concurrence
// ------------------------------------------

const PAGE_SIZE = 100;
const CONCURRENCY = 10;

async function fetchPaginated(path) {
  const results = [];

  for (let index = 0; ; index += PAGE_SIZE) {
    const result = await requestDeezer(path, {
      index,
      limit: PAGE_SIZE,
    });

    if (!Array.isArray(result.data)) {
      throw new Error(`Réponse invalide : ${path}`);
    }

    results.push(...result.data);

    if (result.data.length < PAGE_SIZE) {
      break;
    }
  }

  return uniqueBy(results, "id");
}

function uniqueBy(items, key) {
  return [...new Map(items.map((item) => [item[key], item])).values()];
}

async function mapWithConcurrency(items, concurrency, callback) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex++;

      if (index >= items.length) return;

      results[index] = await callback(items[index], index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );

  return results;
}

// ------------------------------------------
// Lecture du JSON
// ------------------------------------------

async function loadArtists(artistName) {
  const content = await readFile(INPUT_FILE, "utf-8");
  const json = JSON.parse(content);

  if (!Array.isArray(json.artists)) {
    throw new Error("Structure JSON invalide : artists.");
  }

  let artists = json.artists;

  console.log(artistName);

  if (artistName) {
    artists = artists.filter(
      (artist) => artist.name.toLowerCase() === artistName.toLowerCase(),
    );
  }

  if (artists.length === 0) {
    throw new Error("Aucun artiste trouvé.");
  }

  return artists;
}

// ------------------------------------------
// Reduction des champs JSON
// ------------------------------------------

function normalizeAlbum(album) {
  const { tracks, artist, contributors, ...normalizedAlbum } = album;

  return {
    ...normalizedAlbum,
    artist: {
      id: artist?.id,
    },
  };
}

function normalizeTrack(track) {
  const {
    available_countries,
    artist,
    album,
    contributors,
    ...normalizedTrack
  } = track;

  return {
    ...normalizedTrack,

    artist: {
      id: artist?.id,
    },

    album: {
      id: album?.id,
    },

    contributors: Array.isArray(contributors)
      ? contributors.map(({ id, type, role }) => ({
          id,
          type,
          role,
        }))
      : [],
  };
}

// ------------------------------------------
// Traitement d'un artiste
// ------------------------------------------

async function fetchArtistInfo(artistId) {
  return requestDeezer(`artist/${artistId}`);
}

// ------------------------------------------
// Extraction des IDs uniques des contributeurs
// ------------------------------------------

function extractContributorIds(tracks) {
  const contributorIds = new Set();

  for (const track of tracks) {
    if (!Array.isArray(track.contributors)) continue;

    for (const contributor of track.contributors) {
      if (Number.isSafeInteger(contributor.id) && contributor.id > 0) {
        contributorIds.add(contributor.id);
      }
    }
  }

  return [...contributorIds];
}

// ------------------------------------------
// Récupération des informations des contributeurs
// ------------------------------------------

async function fetchContributorsData(tracks) {
  const contributorIds = extractContributorIds(tracks);

  console.log("\n====================================");
  console.log("RÉCUPÉRATION DES CONTRIBUTEURS");
  console.log("====================================");
  console.log(`Contributeurs uniques : ${contributorIds.length}`);

  const errors = [];

  const artistResults = await mapWithConcurrency(
    contributorIds,
    CONCURRENCY,
    async (artistId) => {
      try {
        return await fetchArtistInfo(artistId);
      } catch (error) {
        errors.push({
          type: "contributor",
          artist_id: artistId,
          message: error.message,
        });

        console.error(`Erreur artiste ${artistId} : ${error.message}`);

        return null;
      }
    },
  );

  const artists = artistResults.filter(Boolean);

  console.log(`Artistes récupérés : ${artists.length}`);
  console.log(`Erreurs : ${errors.length}`);

  return {
    artists,
    errors,
  };
}

// ------------------------------------------
// Traitement d'un album
// ------------------------------------------

async function fetchAlbumData(albumId, expectedTitle) {
  console.log(`Album ${albumId} : ${expectedTitle}`);

  const errors = [];

  // 1. Détail de l'album
  const album = await requestDeezer(`album/${albumId}`);

  // 2. Vérification du nombre de morceaux
  if (Number(album.nb_tracks) <= 1) {
    console.log(`  -> Album ignoré (mono-titre)`);
    return {
      album: normalizeAlbum(album),
      tracks: [],
      errors: [],
    };
  }

  // 3. Récupération de la tracklist
  const tracklist = await fetchPaginated(`album/${albumId}/tracks`);

  // 4. Récupération détaillée des morceaux
  const trackResults = await mapWithConcurrency(
    tracklist,
    CONCURRENCY,
    async (trackInfo) => {
      try {
        return await requestDeezer(`track/${trackInfo.id}`);
      } catch (error) {
        errors.push({
          type: "track",
          track_id: trackInfo.id,
          album_id: albumId,
          message: error.message,
        });

        console.error(`  Erreur track ${trackInfo.id} : ${error.message}`);

        return null;
      }
    },
  );

  // 5. Conservation des tracks récupérés
  const successfulTracks = trackResults.filter(Boolean);

  console.log(
    `  -> ${successfulTracks.length}/${tracklist.length} tracks récupérés`,
  );

  return {
    album: normalizeAlbum(album),
    tracks: successfulTracks.map(normalizeTrack),
    errors,
  };
}

// ------------------------------------------
// Traitement d'un artiste
// ------------------------------------------

async function fetchArtistData(artist) {
  const albumEntries = Object.entries(artist.albums || {});

  console.log(`\nArtiste : ${artist.name}`);
  console.log(`Albums référencés : ${albumEntries.length}`);

  const errors = [];

  const albumResults = await mapWithConcurrency(
    albumEntries,
    CONCURRENCY,
    async ([albumId, albumTitle]) => {
      try {
        return await fetchAlbumData(Number(albumId), albumTitle);
      } catch (error) {
        errors.push({
          type: "album",
          album_id: Number(albumId),
          message: error.message,
        });

        console.error(`Erreur album ${albumId} : ${error.message}`);

        return null;
      }
    },
  );

  const successfulAlbums = albumResults.filter(Boolean);

  // Récupération des erreurs des tracks
  for (const result of successfulAlbums) {
    errors.push(...result.errors);
  }

  // Albums récupérés
  const albums = successfulAlbums.map((result) => result.album);

  // Tous les morceaux de l'artiste
  const tracks = uniqueBy(
    successfulAlbums.flatMap((result) => result.tracks),
    "id",
  );

  return {
    albums,
    tracks,
    errors,
  };
}

// ------------------------------------------
// Collecte globale
// ------------------------------------------

async function fetchCatalog(sourceArtists) {
  const errors = [];

  console.log("\n====================================");
  console.log("RÉCUPÉRATION DU CATALOGUE");
  console.log("====================================");

  // 1. Récupération des artistes sources

  const artistResults = await mapWithConcurrency(
    sourceArtists,
    CONCURRENCY,
    async (artist) => {
      try {
        return await fetchArtistData(artist);
      } catch (error) {
        errors.push({
          type: "artist",
          artist_id: artist.id,
          message: error.message,
        });

        console.error(`Erreur artiste ${artist.name} : ${error.message}`);

        return null;
      }
    },
  );

  const successfulArtists = artistResults.filter(Boolean);

  // 2. Regroupement des albums

  const albums = uniqueBy(
    successfulArtists.flatMap((result) => result.albums),
    "id",
  );

  // 3. Regroupement des tracks

  const tracks = uniqueBy(
    successfulArtists.flatMap((result) => result.tracks),
    "id",
  );

  // 4. Regroupement des erreurs albums et artistes

  for (const result of successfulArtists) {
    errors.push(...result.errors);
  }

  // 5. Récupération globale des contributeurs

  const contributorResults = await fetchContributorsData(tracks);

  const contributors = uniqueBy(contributorResults.artists, "id");

  errors.push(...contributorResults.errors);

  const catalog = {
    metadata: {
      generated_at: new Date().toISOString(),
      complete: errors.length === 0,
      artist_count: successfulArtists.length,
      contributor_count: contributors.length,
      album_count: albums.length,
      track_count: tracks.length,
      error_count: errors.length,
    },
    source: sourceArtists,
    albums,
    tracks,
    contributors,
    errors,
  };

  await writeFile(OUTPUT_FILE, JSON.stringify(catalog, null, 2), "utf-8");

  console.log("\n==================================");
  console.log("CATALOGUE RÉCUPÉRÉ");
  console.log("==================================");
  console.log(`Artists : ${successfulArtists.length}`);
  console.log(`Albums : ${albums.length}`);
  console.log(`Tracks : ${tracks.length}`);
  console.log(`Contributors : ${catalog.contributors.length}`);
  console.log(`Erreurs : ${errors.length}`);
  console.log(`Collecte complète : ${errors.length === 0}`);
  console.log(`Fichier : ${OUTPUT_FILE}`);
}

// ------------------------------------------
// Execution
// ------------------------------------------

const artistName = process.argv[2] || null;

try {
  const artists = await loadArtists(artistName);
  await fetchCatalog(artists);
} catch (error) {
  console.error("ERREUR :", error.message);
  process.exitCode = 1;
}
