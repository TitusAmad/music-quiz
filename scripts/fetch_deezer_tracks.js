const DEEZER_API = "https://api.deezer.com";

const MAX_RETRIES = 4;
const CONCURRENCY = 10;

// ------------------------------------------
// Gestion du timing des requêtes
// ------------------------------------------

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createRateLimiter(maxRequests, windowMs) {
  const timestamps = [];

  return {
    async wait() {
      while (true) {
        const now = Date.now();

        while (timestamps.length > 0 && now - timestamps[0] >= windowMs) {
          timestamps.shift();
        }

        if (timestamps.length < maxRequests) {
          timestamps.push(Date.now());
          return;
        }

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
// Gestion de la concurrence
// ------------------------------------------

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
// Récupération des previews
// ------------------------------------------

/**
 * Récupère les previews Deezer sur une plage d'index.
 *
 * @param {Array} tracks
 * @param {number} startIndex Index de début (inclus)
 * @param {number} endIndex Index de fin (inclus)
 *
 * @returns {Promise<Array>}
 */
export async function fetchDeezerPreviews(
  tracks,
  startIndex = 0,
  endIndex = tracks.length - 1,
) {
  if (!Array.isArray(tracks)) {
    throw new Error("Les données doivent être un tableau.");
  }

  if (
    !Number.isInteger(startIndex) ||
    !Number.isInteger(endIndex) ||
    startIndex < 0 ||
    endIndex < startIndex ||
    endIndex >= tracks.length
  ) {
    throw new Error("Plage d'index invalide.");
  }

  // Extraction de la plage demandée
  const selectedTracks = tracks.slice(startIndex, endIndex + 1);

  console.log("\n====================================");
  console.log("RÉCUPÉRATION DES PREVIEWS DEEZER");
  console.log("====================================");

  console.log(`Index : ${startIndex} à ${endIndex}`);
  console.log(`Morceaux à traiter : ${selectedTracks.length}`);

  const errors = [];

  const results = await mapWithConcurrency(
    selectedTracks,
    CONCURRENCY,
    async (trackInfo, index) => {
      try {
        if (!trackInfo.deezer_id) {
          throw new Error("deezer_id manquant");
        }

        const track = await requestDeezer(`track/${trackInfo.deezer_id}`);

        console.log(`Preview récupérée : ${trackInfo.deezer_id}`);

        return {
          deezer_id: trackInfo.deezer_id,
          preview: track.preview || null,
        };
      } catch (error) {
        errors.push({
          deezer_id: trackInfo.deezer_id,
          message: error.message,
        });

        console.error(`Erreur track ${trackInfo.deezer_id} : ${error.message}`);

        return {
          deezer_id: trackInfo.deezer_id,
          preview: null,
        };
      }
    },
  );

  console.log("\n====================================");
  console.log("RÉSULTAT");
  console.log("====================================");
  console.log(`Tracks traités : ${results.length}`);
  console.log(`Erreurs : ${errors.length}`);

  return results;
}
