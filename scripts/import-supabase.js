import process from "node:process";
import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

// ==========================================
// CONFIGURATION
// ==========================================

config({ path: ".env.import" });

const INPUT_FILE = "./data/deezer-catalog.json";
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
    theme: "hits-populaires",
    dryRun: false,
    allowIncomplete: false,
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--env":
        options.env = args[++i];
        break;

      case "--theme":
        options.theme = args[++i];
        break;

      case "--dry-run":
        options.dryRun = true;
        break;

      case "--allow-incomplete":
        options.allowIncomplete = true;
        break;

      default:
        throw new Error(`Argument inconnu : ${args[i]}`);
    }
  }

  if (!["local", "cloud"].includes(options.env)) {
    throw new Error("--env local ou cloud obligatoire.");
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
// LECTURE DU CATALOGUE
// ==========================================

async function loadCatalog(allowIncomplete) {
  const content = await readFile(INPUT_FILE, "utf-8");
  const catalog = JSON.parse(content);

  if (!Array.isArray(catalog.tracks)) {
    throw new Error("Catalogue invalide : tracks.");
  }

  if (catalog.metadata?.complete !== true && !allowIncomplete) {
    throw new Error(
      "Le catalogue est incomplet. " +
        "Vérifie les erreurs ou utilise --allow-incomplete.",
    );
  }

  console.log("\nCatalogue chargé :");
  console.log(`Artistes : ${catalog.artists?.length || 0}`);
  console.log(`Albums : ${catalog.albums?.length || 0}`);
  console.log(`Tracks : ${catalog.tracks.length}`);
  console.log(`Collecte complète : ${catalog.metadata?.complete}`);

  return catalog;
}

// ==========================================
// NORMALISATION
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
      // Par défaut, Supabase ignore les doublons sur la clé de conflit.
      // Pour forcer la mise à jour, on peut utiliser ignoreDuplicates: false.
      ignoreDuplicates: false,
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
  const uniqueIds = [...new Set(deezerIds)];

  if (uniqueIds.length === 0) {
    return new Map();
  }

  const result = new Map();

  // Eviter les limites de paramètres SQL/API
  for (const batch of chunks(uniqueIds, BATCH_SIZE)) {
    const { data, error } = await supabase
      .from(table)
      .select("id, deezer_id")
      .in("deezer_id", batch);

    if (error) {
      throw new Error(`${table} : ${error.message}`);
    }

    for (const row of data) {
      result.set(Number(row.deezer_id), row.id);
    }
  }

  return result;
}

// ==========================================
// IMPORTATION
// ==========================================

async function importCatalog(options) {
  const environment = ENVIRONMENTS[options.env];

  if (!environment.url || !environment.key) {
    throw new Error(`Configuration Supabase manquante pour ${options.env}.`);
  }

  // 1. Lecture JSON

  const catalog = await loadCatalog(options.allowIncomplete);

  if (catalog.tracks.length === 0) {
    console.log("Aucun morceau à importer.");
    return;
  }

  // 2. Normalisation

  const data = normalizeTracks(catalog.tracks);

  console.log("\nDonnées normalisées :");
  console.log(`Artistes : ${data.artists.length}`);
  console.log(`Albums : ${data.albums.length}`);
  console.log(`Tracks : ${data.tracks.length}`);

  // 3. Simulation

  if (options.dryRun) {
    console.log("\nMode simulation : aucune écriture.");

    console.table(
      data.tracks.slice(0, 10).map((track) => ({
        deezer_id: track.deezer_id,
        title: track.title,
        artist_deezer_id: track.artist_deezer_id,
        album_deezer_id: track.album_deezer_id,
      })),
    );

    return;
  }

  // 4. Client Supabase

  const supabase = createClient(environment.url, environment.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // 5. Vérification thématique

  const { data: theme, error: themeError } = await supabase
    .from("themes")
    .select("id, name, slug")
    .eq("slug", options.theme)
    .single();

  if (themeError || !theme) {
    throw new Error(`Thématique introuvable : ${options.theme}`);
  }

  console.log(`\nThématique : ${theme.name}`);

  // 6. Artistes

  console.log("\nImport des artistes...");

  await upsertBatches(supabase, "artists", data.artists, "deezer_id");

  const artistMap = await fetchIdMap(
    supabase,
    "artists",
    data.artists.map((item) => item.deezer_id),
  );

  if (artistMap.size !== data.artists.length) {
    throw new Error("Certains artistes n'ont pas été retrouvés.");
  }

  // 7. Albums

  console.log("Import des albums...");

  const albumsToInsert = data.albums.map((album) => {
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
    data.albums.map((item) => item.deezer_id),
  );

  if (albumMap.size !== data.albums.length) {
    throw new Error("Certains albums n'ont pas été retrouvés.");
  }

  // 8. Tracks

  console.log("Import des morceaux...");

  const tracksToInsert = data.tracks.map((track) => {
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
    data.tracks.map((item) => item.deezer_id),
  );

  if (trackMap.size !== data.tracks.length) {
    throw new Error("Certains morceaux n'ont pas été retrouvés.");
  }

  // 9. Associations thématiques

  console.log("Association à la thématique...");

  const associations = data.tracks.map((track) => {
    const trackId = trackMap.get(track.deezer_id);

    if (!trackId) {
      throw new Error(`Morceau introuvable : ${track.deezer_id}`);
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

  // 10. Bilan

  console.log("\n==================================");
  console.log("IMPORT TERMINE");
  console.log("==================================");
  console.log(`Environnement : ${options.env}`);
  console.log(`Artistes : ${artistMap.size}`);
  console.log(`Albums : ${albumMap.size}`);
  console.log(`Tracks : ${trackMap.size}`);
  console.log(`Associations : ${associations.length}`);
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
