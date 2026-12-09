import process from "node:process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

// ==========================================
// CONFIGURATION
// ==========================================

config({ path: ".env.import" });

const BATCH_SIZE = 100;
const DEFAULT_JSON_FILE = "./deezer-catalog.json";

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
    file: DEFAULT_JSON_FILE,
    dryRun: false,
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--env":
        options.env = args[++i];
        break;
      case "--file":
        options.file = args[++i];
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

  if (!options.file) {
    throw new Error("Le chemin du fichier JSON est obligatoire.");
  }

  return options;
}

// ==========================================
// UTILITAIRES
// ==========================================

function chunks(items, size = BATCH_SIZE) {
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

function getGenres(album) {
  if (Array.isArray(album.genres?.data)) {
    return album.genres.data;
  }

  if (Array.isArray(album.genres)) {
    return album.genres;
  }

  return [];
}

function validateDeezerId(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`Identifiant Deezer invalide : ${label} (${value}).`);
  }

  return value;
}

// ==========================================
// LECTURE DU JSON
// ==========================================

async function loadCatalog(file) {
  const filePath = resolve(file);

  console.log(`Fichier source : ${filePath}`);

  let content;

  try {
    content = await readFile(filePath, "utf8");
  } catch (error) {
    throw new Error(`Impossible de lire le fichier JSON : ${error.message}`);
  }

  let catalog;

  try {
    catalog = JSON.parse(content);
  } catch {
    throw new Error("Le fichier JSON est invalide.");
  }

  if (
    !catalog ||
    !Array.isArray(catalog.artists) ||
    !Array.isArray(catalog.albums) ||
    !Array.isArray(catalog.tracks)
  ) {
    throw new Error(
      "Structure JSON invalide : artists, albums et tracks sont obligatoires.",
    );
  }

  return catalog;
}

// ==========================================
// NORMALISATION : ARTISTS
// ==========================================

function normalizeArtists(artists) {
  const normalized = artists.map((artist) => ({
    deezer_id: validateDeezerId(artist.id, "artist.id"),
    name: artist.name,

    picture_url: artist.picture || null,
    picture_small_url: artist.picture_small || null,
    picture_medium_url: artist.picture_medium || null,
    picture_big_url: artist.picture_big || null,
    picture_xl_url: artist.picture_xl || null,

    link_url: artist.link || null,
    tracklist_url: artist.tracklist || null,

    nb_album: Number.isInteger(artist.nb_album) ? artist.nb_album : null,

    nb_fan: Number.isInteger(artist.nb_fan) ? artist.nb_fan : null,
  }));

  for (const artist of normalized) {
    if (typeof artist.name !== "string" || !artist.name.trim()) {
      throw new Error(`Nom manquant pour l'artiste ${artist.deezer_id}.`);
    }
  }

  return uniqueBy(normalized, "deezer_id");
}

// ==========================================
// NORMALISATION : ALBUMS
// ==========================================

function normalizeAlbums(albums) {
  const normalized = albums.map((album) => ({
    deezer_id: validateDeezerId(album.id, "album.id"),

    artist_deezer_id: validateDeezerId(
      album.artist?.id,
      `album ${album.id} artist.id`,
    ),

    title: album.title,

    cover_url: album.cover || null,
    cover_small_url: album.cover_small || null,
    cover_medium_url: album.cover_medium || null,
    cover_big_url: album.cover_big || null,
    cover_xl_url: album.cover_xl || null,

    label: album.label || null,
    upc: album.upc || null,

    nb_tracks: Number.isInteger(album.nb_tracks) ? album.nb_tracks : null,

    duration: Number.isInteger(album.duration) ? album.duration : null,

    fans: Number.isInteger(album.fans) ? album.fans : null,

    release_date: validateReleaseDate(album.release_date),

    record_type: album.record_type || null,

    explicit_lyrics:
      typeof album.explicit_lyrics === "boolean" ? album.explicit_lyrics : null,

    link_url: album.link || null,
    tracklist_url: album.tracklist || null,
  }));

  for (const album of normalized) {
    if (typeof album.title !== "string" || !album.title.trim()) {
      throw new Error(`Titre manquant pour l'album ${album.deezer_id}.`);
    }
  }

  return uniqueBy(normalized, "deezer_id");
}

// ==========================================
// NORMALISATION : TRACKS
// ==========================================

function normalizeTracks(tracks) {
  const normalized = tracks.map((track) => ({
    deezer_id: validateDeezerId(track.id, "track.id"),

    artist_deezer_id: validateDeezerId(
      track.artist?.id,
      `track ${track.id} artist.id`,
    ),

    album_deezer_id: validateDeezerId(
      track.album?.id,
      `track ${track.id} album.id`,
    ),

    title: track.title,

    duration: Number.isInteger(track.duration) ? track.duration : null,

    track_position: Number.isInteger(track.track_position)
      ? track.track_position
      : null,

    disk_number: Number.isInteger(track.disk_number) ? track.disk_number : null,

    rank: Number.isInteger(track.rank) ? track.rank : null,

    release_date: validateReleaseDate(track.release_date),

    contributors: Array.isArray(track.contributors) ? track.contributors : [],

    isrc: track.isrc || null,

    preview_url: track.preview || null,
    link_url: track.link || null,

    explicit_lyrics:
      typeof track.explicit_lyrics === "boolean" ? track.explicit_lyrics : null,
  }));

  for (const track of normalized) {
    if (typeof track.title !== "string" || !track.title.trim()) {
      throw new Error(`Titre manquant pour le morceau ${track.deezer_id}.`);
    }
  }

  return uniqueBy(normalized, "deezer_id");
}

// ==========================================
// EXTRACTION : GENRES
// ==========================================

function extractGenres(albums) {
  const genres = albums.flatMap((album) =>
    getGenres(album).map((genre) => ({
      deezer_id: validateDeezerId(genre.id, `genre de l'album ${album.id}`),
      name: genre.name,
    })),
  );

  for (const genre of genres) {
    if (typeof genre.name !== "string" || !genre.name.trim()) {
      throw new Error(`Nom manquant pour le genre ${genre.deezer_id}.`);
    }
  }

  return uniqueBy(genres, "deezer_id");
}

// ==========================================
// IMPORT SUPABASE
// ==========================================

// ==========================================
// SUPABASE : INSERTION PAR LOT
// ==========================================

async function upsertBatches(supabase, table, rows, conflict) {
  for (const [index, batch] of chunks(rows).entries()) {
    const { error } = await supabase.from(table).upsert(batch, {
      onConflict: conflict,
    });

    if (error) {
      throw new Error(`${table} : ${error.message} (lot ${index + 1})`);
    }

    console.log(
      `${table} : ${Math.min((index + 1) * BATCH_SIZE, rows.length)}/${rows.length}`,
    );
  }
}

// ==========================================
// SUPABASE : RECUPERATION DES ID
// ==========================================

async function fetchIdMap(supabase, table, deezerIds) {
  const result = new Map();

  for (const batch of chunks(deezerIds)) {
    if (batch.length === 0) continue;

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
// VALIDATION DES RELATIONS
// ==========================================

function getInternalId(map, deezerId, label) {
  const id = map.get(deezerId);

  if (!id) {
    throw new Error(`${label} introuvable pour le Deezer ID ${deezerId}.`);
  }

  return id;
}

// ==========================================
// PREPARATION DES ASSOCIATIONS
// ==========================================

function buildAlbumGenres(albums, albumMap, genreMap) {
  const associations = [];

  for (const album of albums) {
    const albumId = getInternalId(albumMap, album.id, "Album");

    for (const genre of getGenres(album)) {
      const genreId = getInternalId(genreMap, genre.id, "Genre");

      associations.push({
        album_id: albumId,
        genre_id: genreId,
      });
    }
  }

  return [
    ...new Map(
      associations.map((association) => [
        `${association.album_id}-${association.genre_id}`,
        association,
      ]),
    ).values(),
  ];
}

// ==========================================
// SYNCHRONISATION ALBUM_GENRES
// ==========================================

async function syncAlbumGenres(supabase, albums, associations) {
  if (albums.length === 0) {
    console.log("Aucun album à synchroniser.");
    return;
  }

  console.log("\nSynchronisation album_genres...");

  // 1. Insertion des associations souhaitées

  await upsertBatches(
    supabase,
    "album_genres",
    associations,
    "album_id,genre_id",
  );

  // 2. Nettoyage des anciennes associations

  const associationsByAlbum = new Map();

  for (const association of associations) {
    if (!associationsByAlbum.has(association.album_id)) {
      associationsByAlbum.set(association.album_id, []);
    }

    associationsByAlbum.get(association.album_id).push(association.genre_id);
  }

  const albumIds = [...new Set(albums.map((album) => album.internal_id))];

  for (const albumId of albumIds) {
    const genreIds = [...new Set(associationsByAlbum.get(albumId) || [])];

    let query = supabase.from("album_genres").delete().eq("album_id", albumId);

    if (genreIds.length > 0) {
      query = query.not("genre_id", "in", `(${genreIds.join(",")})`);
    }

    const { error } = await query;

    if (error) {
      throw new Error(
        `album_genres : nettoyage de l'album ${albumId} : ${error.message}`,
      );
    }
  }

  console.log(
    `Associations album_genres synchronisées : ${associations.length}`,
  );
}

// ==========================================
// IMPORTATION
// ==========================================

async function importCatalog(options) {
  const environment = ENVIRONMENTS[options.env];

  if (!options.dryRun && (!environment.url || !environment.key)) {
    throw new Error(`Configuration Supabase manquante pour ${options.env}.`);
  }

  console.log("\n====================================");
  console.log("IMPORT DEEZER - SUPABASE");
  console.log("====================================");
  console.log(`Environnement : ${options.env}`);
  console.log(`Fichier : ${options.file}`);
  console.log(`Simulation : ${options.dryRun ? "Oui" : "Non"}`);
  console.log("====================================\n");

  // 1. Lecture JSON

  const catalog = await loadCatalog(options.file);

  // 2. Normalisation

  const artists = normalizeArtists(catalog.artists);
  const albums = normalizeAlbums(catalog.albums);
  const tracks = normalizeTracks(catalog.tracks);
  const genres = extractGenres(catalog.albums);

  console.log("\nDonnées détectées :");
  console.log(`Artistes : ${artists.length}`);
  console.log(`Albums : ${albums.length}`);
  console.log(`Morceaux : ${tracks.length}`);
  console.log(`Genres : ${genres.length}`);

  // 3. Vérification des relations

  const artistIds = new Set(artists.map((artist) => artist.deezer_id));

  const albumIds = new Set(albums.map((album) => album.deezer_id));

  for (const album of albums) {
    if (!artistIds.has(album.artist_deezer_id)) {
      throw new Error(
        `Artiste ${album.artist_deezer_id} absent du JSON pour l'album ${album.deezer_id}.`,
      );
    }
  }

  for (const track of tracks) {
    if (!artistIds.has(track.artist_deezer_id)) {
      throw new Error(
        `Artiste ${track.artist_deezer_id} absent du JSON pour le morceau ${track.deezer_id}.`,
      );
    }

    if (!albumIds.has(track.album_deezer_id)) {
      throw new Error(
        `Album ${track.album_deezer_id} absent du JSON pour le morceau ${track.deezer_id}.`,
      );
    }
  }

  // 4. Mode simulation

  if (options.dryRun) {
    console.log("\nMode simulation : aucune écriture effectuée.");

    console.table(
      tracks.slice(0, 10).map((track) => ({
        deezer_id: track.deezer_id,
        title: track.title,
        artist_deezer_id: track.artist_deezer_id,
        album_deezer_id: track.album_deezer_id,
      })),
    );

    console.table(genres);

    return;
  }

  // 5. Connexion Supabase

  const supabase = createClient(environment.url, environment.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // 6. Artistes

  console.log("\nIMPORT DES ARTISTES");

  await upsertBatches(supabase, "artists", artists, "deezer_id");

  const artistMap = await fetchIdMap(
    supabase,
    "artists",
    artists.map((artist) => artist.deezer_id),
  );

  if (artistMap.size !== artists.length) {
    throw new Error("Certains artistes n'ont pas été retrouvés.");
  }

  // 7. Albums

  console.log("\nIMPORT DES ALBUMS");

  const albumsToInsert = albums.map((album) => ({
    deezer_id: album.deezer_id,
    artist_id: getInternalId(artistMap, album.artist_deezer_id, "Artiste"),
    title: album.title,
    cover_url: album.cover_url,
    cover_small_url: album.cover_small_url,
    cover_medium_url: album.cover_medium_url,
    cover_big_url: album.cover_big_url,
    cover_xl_url: album.cover_xl_url,
    label: album.label,
    upc: album.upc,
    nb_tracks: album.nb_tracks,
    duration: album.duration,
    fans: album.fans,
    release_date: album.release_date,
    record_type: album.record_type,
    explicit_lyrics: album.explicit_lyrics,
    link_url: album.link_url,
    tracklist_url: album.tracklist_url,
  }));

  await upsertBatches(supabase, "albums", albumsToInsert, "deezer_id");

  const albumMap = await fetchIdMap(
    supabase,
    "albums",
    albums.map((album) => album.deezer_id),
  );

  if (albumMap.size !== albums.length) {
    throw new Error("Certains albums n'ont pas été retrouvés.");
  }

  // 8. Tracks

  console.log("\nIMPORT DES MORCEAUX");

  const tracksToInsert = tracks.map((track) => ({
    deezer_id: track.deezer_id,
    artist_id: getInternalId(artistMap, track.artist_deezer_id, "Artiste"),
    album_id: getInternalId(albumMap, track.album_deezer_id, "Album"),
    title: track.title,
    duration: track.duration,
    track_position: track.track_position,
    disk_number: track.disk_number,
    rank: track.rank,
    release_date: track.release_date,
    contributors: track.contributors,
    isrc: track.isrc,
    preview_url: track.preview_url,
    link_url: track.link_url,
    explicit_lyrics: track.explicit_lyrics,
  }));

  await upsertBatches(supabase, "tracks", tracksToInsert, "deezer_id");

  const trackMap = await fetchIdMap(
    supabase,
    "tracks",
    tracks.map((track) => track.deezer_id),
  );

  if (trackMap.size !== tracks.length) {
    throw new Error("Certains morceaux n'ont pas été retrouvés.");
  }

  // 9. Genres

  console.log("\nIMPORT DES GENRES");

  await upsertBatches(supabase, "genres", genres, "deezer_id");

  const genreMap = await fetchIdMap(
    supabase,
    "genres",
    genres.map((genre) => genre.deezer_id),
  );

  if (genreMap.size !== genres.length) {
    throw new Error("Certains genres n'ont pas été retrouvés.");
  }

  // 10. Associations album_genres

  const associations = buildAlbumGenres(catalog.albums, albumMap, genreMap);

  const albumsWithInternalIds = albums.map((album) => ({
    ...album,
    internal_id: getInternalId(albumMap, album.deezer_id, "Album"),
  }));

  await syncAlbumGenres(supabase, albumsWithInternalIds, associations);

  // 11. Bilan

  console.log("\n====================================");
  console.log("IMPORT TERMINÉ");
  console.log("====================================");
  console.log(`Environnement : ${options.env}`);
  console.log(`Artistes : ${artistMap.size}`);
  console.log(`Albums : ${albumMap.size}`);
  console.log(`Morceaux : ${trackMap.size}`);
  console.log(`Genres : ${genreMap.size}`);
  console.log(`Associations album_genres : ${associations.length}`);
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
