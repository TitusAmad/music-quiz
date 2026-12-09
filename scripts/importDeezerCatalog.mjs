import process from "node:process";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

// ==========================================
// CONFIGURATION
// ==========================================

config({ path: ".env.import" });

const DEEZER_API = "https://api.deezer.com";
const MAX_TRACKS = 200;
const PAGE_SIZE = 100;
const BATCH_SIZE = 100;

const ENVIRONMENTS = {
  local: {
    url: process.env.SUPABASE_LOCAL_URL,
    key: process.env.SUPABASE_LOCAL_SERVICE_ROLE_KEY,
  },
  cloud: {
    url: process.env.SUPABASE_CLOUD_URL,
    key: process.env.SUPABASE_CLOUD_SERVICE_ROLE_KEY,
  },
};

// ==========================================
// ARGUMENTS CLI
// ==========================================

function getArguments() {
  const args = process.argv.slice(2);

  const options = {
    env: null,
    limit: 200,
    theme: "hits-populaires",
    dryRun: false,
    source: "chart",
    query: null,
    id: null,
    genreId: 0,
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--env":
        options.env = args[++i];
        break;
      case "--limit":
        options.limit = Number(args[++i]);
        break;
      case "--theme":
        options.theme = args[++i];
        break;
      case "--source":
        options.source = args[++i];
        break;
      case "--query":
        options.query = args[++i];
        break;
      case "--id":
        options.id = Number(args[++i]);
        break;
      case "--genre-id":
        options.genreId = Number(args[++i]);
        break;
      case "--dry-run":
        options.dryRun = true;
        break;
      default:
        throw new Error(`Argument inconnu : ${args[i]}`);
    }
  }

  if (!["local", "cloud"].includes(options.env)) {
    throw new Error("Utilisation obligatoire de --env local ou cloud.");
  }

  if (
    !Number.isInteger(options.limit) ||
    options.limit < 1 ||
    options.limit > MAX_TRACKS
  ) {
    throw new Error(`--limit doit être compris entre 1 et ${MAX_TRACKS}.`);
  }

  if (
    !["chart", "search", "artist-top", "album", "playlist"].includes(
      options.source,
    )
  ) {
    throw new Error("Source invalide.");
  }

  if (
    options.source === "search" &&
    (!options.query || !options.query.trim())
  ) {
    throw new Error("--query est obligatoire pour la recherche.");
  }

  if (
    ["artist-top", "album", "playlist"].includes(options.source) &&
    (!Number.isSafeInteger(options.id) || options.id <= 0)
  ) {
    throw new Error("--id est obligatoire pour cette source.");
  }

  if (!Number.isSafeInteger(options.genreId) || options.genreId < 0) {
    throw new Error("--genre-id invalide.");
  }

  if (!/^[a-z0-9-]+$/.test(options.theme)) {
    throw new Error("Slug de thématique invalide.");
  }

  return options;
}

// ==========================================
// UTILITAIRES
// ==========================================

function chunks(items, size) {
  const result = [];

  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }

  return result;
}

function uniqueBy(items, key) {
  return [...new Map(items.map((item) => [item[key], item])).values()];
}

function validateReleaseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : null;
}

// ==========================================
// DEEZER : RECUPERATION DES MORCEAUX
// ==========================================

// ==========================================
// DEEZER : CLIENT HTTP
// ==========================================

async function requestDeezer(path, params = {}) {
  const url = new URL(`${DEEZER_API}/${path}`);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Erreur HTTP Deezer : ${response.status}`);
  }

  const result = await response.json();

  if (result.error) {
    throw new Error(`Erreur Deezer : ${JSON.stringify(result.error)}`);
  }

  return result;
}

// ==========================================
// DEEZER : PAGINATION GENERIQUE
// ==========================================

async function fetchPaginated(path, limit, params = {}) {
  const results = [];

  for (let offset = 0; offset < limit; offset += PAGE_SIZE) {
    const pageLimit = Math.min(PAGE_SIZE, limit - offset);

    console.log(`Deezer : récupération ${offset + 1} à ${offset + pageLimit}`);

    const result = await requestDeezer(path, {
      ...params,
      index: offset,
      limit: pageLimit,
    });

    if (!Array.isArray(result.data)) {
      throw new Error(`Réponse Deezer invalide sur ${path}.`);
    }

    results.push(...result.data);

    if (result.data.length < pageLimit) {
      break;
    }
  }

  return uniqueBy(results, "id").slice(0, limit);
}

// ==========================================
// DEEZER : SELECTION DE LA SOURCE
// ==========================================

async function fetchDeezerTracks(options) {
  const { source, limit, query, id, genreId } = options;

  switch (source) {
    // Classement général ou par genre
    case "chart": {
      return fetchPaginated(`chart/${genreId}/tracks`, limit);
    }

    // Recherche de morceaux
    case "search": {
      return fetchPaginated("search", limit, { q: query.trim() });
    }

    // Top d'un artiste
    case "artist-top": {
      return fetchPaginated(`artist/${id}/top`, limit);
    }

    // Morceaux d'un album
    case "album": {
      const album = await requestDeezer(`album/${id}`);

      const tracks = await fetchPaginated(`album/${id}/tracks`, limit);

      // Certaines réponses de tracklist ne contiennent
      // pas toutes les informations de l'album.
      return tracks.map((track) => ({
        ...track,
        album: track.album || {
          id: album.id,
          title: album.title,
          cover_medium: album.cover_medium,
          release_date: album.release_date,
        },
      }));
    }

    // Morceaux d'une playlist
    case "playlist": {
      return fetchPaginated(`playlist/${id}/tracks`, limit);
    }

    default:
      throw new Error(`Source non implémentée : ${source}`);
  }
}

// ==========================================
// NORMALISATION DES DONNEES
// ==========================================

function normalizeTracks(tracks) {
  for (const track of tracks) {
    if (
      !Number.isSafeInteger(track.id) ||
      track.id <= 0 ||
      !track.artist ||
      !Number.isSafeInteger(track.artist.id) ||
      track.artist.id <= 0 ||
      !track.album ||
      !Number.isSafeInteger(track.album.id) ||
      track.album.id <= 0 ||
      typeof track.title !== "string" ||
      !track.title.trim()
    ) {
      throw new Error(`Données Deezer invalides pour le morceau ${track.id}.`);
    }
  }

  const artists = uniqueBy(
    tracks.map((track) => ({
      deezer_id: track.artist.id,
      name: track.artist.name,
      picture_url: track.artist.picture_medium || null,
    })),
    "deezer_id",
  );

  const albums = uniqueBy(
    tracks.map((track) => ({
      deezer_id: track.album.id,
      title: track.album.title,
      cover_url: track.album.cover_medium || null,
      release_date: validateReleaseDate(track.album.release_date),
      artist_deezer_id: track.artist.id,
    })),
    "deezer_id",
  );

  const normalizedTracks = tracks.map((track) => ({
    deezer_id: track.id,
    title: track.title,
    duration: Number.isInteger(track.duration) ? track.duration : null,
    rank: Number.isInteger(track.rank) ? track.rank : null,
    preview_url: track.preview || null,
    artist_deezer_id: track.artist.id,
    album_deezer_id: track.album.id,
  }));

  return {
    artists,
    albums,
    tracks: normalizedTracks,
  };
}

// ==========================================
// SUPABASE : INSERTION PAR LOT
// ==========================================

async function upsertBatches(supabase, table, rows, conflict) {
  for (const batch of chunks(rows, BATCH_SIZE)) {
    const { error } = await supabase.from(table).upsert(batch, {
      onConflict: conflict,
      ignoreDuplicates: true,
    });

    if (error) {
      throw new Error(`${table} : ${error.message}`);
    }
  }
}

// ==========================================
// SUPABASE : RECUPERATION DES ID
// ==========================================

async function fetchIdMap(supabase, table, deezerIds) {
  const { data, error } = await supabase
    .from(table)
    .select("id, deezer_id")
    .in("deezer_id", deezerIds);

  if (error) {
    throw new Error(`${table} : ${error.message}`);
  }

  return new Map(data.map((row) => [Number(row.deezer_id), row.id]));
}

// ==========================================
// IMPORTATION
// ==========================================

async function importCatalog(options) {
  const environment = ENVIRONMENTS[options.env];

  if (!environment.url || !environment.key) {
    throw new Error(`Configuration Supabase manquante pour ${options.env}.`);
  }

  const supabase = createClient(environment.url, environment.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  console.log("\n====================================");
  console.log("IMPORT DEEZER");
  console.log("====================================");
  console.log(`Environnement : ${options.env}`);
  console.log(`Limite : ${options.limit}`);
  console.log(`Thématique : ${options.theme}`);
  console.log(`Simulation : ${options.dryRun ? "Oui" : "Non"}`);
  console.log("====================================\n");

  // 1. Récupération Deezer

  const deezerTracks = await fetchDeezerTracks(options);

  console.log(`\nMorceaux récupérés : ${deezerTracks.length}`);

  if (deezerTracks.length === 0) {
    console.log("Aucun morceau à importer.");
    return;
  }

  // 2. Normalisation

  const catalog = normalizeTracks(deezerTracks);

  console.log(`Artistes uniques : ${catalog.artists.length}`);
  console.log(`Albums uniques : ${catalog.albums.length}`);
  console.log(`Morceaux uniques : ${catalog.tracks.length}`);

  // 3. Simulation

  if (options.dryRun) {
    console.log("\nMode simulation : aucune écriture effectuée.");

    console.table(
      catalog.tracks.slice(0, 10).map((track) => ({
        deezer_id: track.deezer_id,
        title: track.title,
        artist: catalog.artists.find(
          (artist) => artist.deezer_id === track.artist_deezer_id,
        )?.name,
      })),
    );

    return;
  }

  // 4. Vérification de la thématique

  const { data: theme, error: themeError } = await supabase
    .from("themes")
    .select("id, name, slug")
    .eq("slug", options.theme)
    .single();

  if (themeError) {
    console.error("Erreur Supabase lors de la recherche :", {
      message: themeError.message,
      code: themeError.code,
      details: themeError.details,
      hint: themeError.hint,
    });

    throw new Error("Échec de la récupération de la thématique.");
  }

  if (!theme) {
    console.error("Thématique recherchée :", options.theme);

    const { data: availableThemes, error } = await supabase
      .from("themes")
      .select("id, name, slug");

    console.log("Thématiques disponibles :", availableThemes);
    console.log("Erreur éventuelle :", error);

    throw new Error("Thématique introuvable.");
  }

  console.log(`\nThématique trouvée : ${theme.name}`);

  // 5. Artistes

  console.log("\nImport des artistes...");

  await upsertBatches(supabase, "artists", catalog.artists, "deezer_id");

  const artistMap = await fetchIdMap(
    supabase,
    "artists",
    catalog.artists.map((artist) => artist.deezer_id),
  );

  if (artistMap.size !== catalog.artists.length) {
    throw new Error("Certains artistes n'ont pas été retrouvés.");
  }

  // 6. Albums

  console.log("Import des albums...");

  const albumsToInsert = catalog.albums.map((album) => {
    const artistId = artistMap.get(album.artist_deezer_id);

    if (!artistId) {
      throw new Error(`Artiste introuvable pour l'album ${album.deezer_id}.`);
    }

    return {
      deezer_id: album.deezer_id,
      artist_id: artistId,
      title: album.title,
      cover_url: album.cover_url,
      release_date: album.release_date,
    };
  });

  await upsertBatches(supabase, "albums", albumsToInsert, "deezer_id");

  const albumMap = await fetchIdMap(
    supabase,
    "albums",
    catalog.albums.map((album) => album.deezer_id),
  );

  if (albumMap.size !== catalog.albums.length) {
    throw new Error("Certains albums n'ont pas été retrouvés.");
  }

  // 7. Morceaux

  console.log("Import des morceaux...");

  const tracksToInsert = catalog.tracks.map((track) => {
    const artistId = artistMap.get(track.artist_deezer_id);
    const albumId = albumMap.get(track.album_deezer_id);

    if (!artistId || !albumId) {
      throw new Error(
        `Relations manquantes pour le morceau ${track.deezer_id}.`,
      );
    }

    return {
      deezer_id: track.deezer_id,
      title: track.title,
      artist_id: artistId,
      album_id: albumId,
      duration: track.duration,
      rank: track.rank,
      preview_url: track.preview_url,
    };
  });

  await upsertBatches(supabase, "tracks", tracksToInsert, "deezer_id");

  const trackMap = await fetchIdMap(
    supabase,
    "tracks",
    catalog.tracks.map((track) => track.deezer_id),
  );

  if (trackMap.size !== catalog.tracks.length) {
    throw new Error("Certains morceaux n'ont pas été retrouvés.");
  }

  // 8. Associations thématiques

  console.log("Association des morceaux à la thématique...");

  const associations = catalog.tracks.map((track) => {
    const trackId = trackMap.get(track.deezer_id);

    if (!trackId) {
      throw new Error(`Morceau introuvable : ${track.deezer_id}.`);
    }

    return {
      track_id: trackId,
      theme_id: theme.id,
    };
  });

  await upsertBatches(
    supabase,
    "track_themes",
    associations,
    "track_id,theme_id",
  );

  // 9. Bilan

  console.log("\n====================================");
  console.log("IMPORT TERMINÉ");
  console.log("====================================");
  console.log(`Environnement : ${options.env}`);
  console.log(`Source : ${options.source}`);
  console.log(`Artistes traités : ${artistMap.size}`);
  console.log(`Albums traités : ${albumMap.size}`);
  console.log(`Morceaux traités : ${trackMap.size}`);
  console.log(`Associations traitées : ${associations.length}`);
  console.log("====================================\n");
}

// ==========================================
// EXECUTION
// ==========================================

try {
  const options = getArguments();

  await importCatalog(options);
} catch (error) {
  console.error("\nERREUR IMPORT :");

  console.error(error instanceof Error ? error.message : error);

  process.exitCode = 1;
}
