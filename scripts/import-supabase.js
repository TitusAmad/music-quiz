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
const DEFAULT_JSON_FILE = "./data/deezer-catalog.json";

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
  return [
    ...new Map(
      items.map((item) => [
        typeof key === "function" ? key(item) : item[key],
        item,
      ]),
    ).values(),
  ];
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

function extractPictureMd5(url) {
  if (typeof url !== "string" || !url.trim()) {
    return null;
  }

  const match = url.match(/\/images\/artist\/([a-f0-9]{32})\//);

  return match ? match[1] : null;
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
    !Array.isArray(catalog.contributors) ||
    !Array.isArray(catalog.albums) ||
    !Array.isArray(catalog.tracks)
  ) {
    throw new Error(
      "Structure JSON invalide : contributors, albums et tracks sont obligatoires.",
    );
  }

  return catalog;
}

// ==========================================
// NORMALISATION : ARTISTS
// ==========================================

function normalizeArtists(artists) {
  const normalized = artists.map((artist) => {
    if (typeof artist.name !== "string" || !artist.name.trim()) {
      throw new Error(`Nom manquant pour l'artiste ${artist.id}.`);
    }

    const name = artist.name.trim();

    return {
      deezer_id: validateDeezerId(artist.id, "artist.id"),

      name,

      // Minuscules, sans accents ni ponctuation
      name_normalized: name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ""),

      // Hash MD5 extrait de l'URL de l'image
      picture_md5: extractPictureMd5(artist.picture_medium),

      // Nombre de fans
      nb_fan:
        Number.isSafeInteger(artist.nb_fan) && artist.nb_fan >= 0
          ? artist.nb_fan
          : null,
    };
  });

  return uniqueBy(normalized, "deezer_id");
}

// ==========================================
// NORMALISATION : ALBUMS
// ==========================================

function normalizeAlbums(albums) {
  const normalized = albums.map((album) => {
    if (typeof album.title !== "string" || !album.title.trim()) {
      throw new Error(`Titre manquant pour l'album ${album.id}.`);
    }

    return {
      deezer_id: validateDeezerId(album.id, "album.id"),

      // Identifiant Deezer de l'artiste
      // Utilisé pour retrouver artists.id en base
      artist_deezer_id:
        album.artist?.id != null
          ? validateDeezerId(album.artist.id, `album ${album.id} artist.id`)
          : null,

      title: album.title.trim(),

      // MD5 de la pochette
      cover_md5:
        typeof album.md5_image === "string" && album.md5_image.trim()
          ? album.md5_image.trim()
          : null,

      label: album.label || null,

      upc: album.upc || null,

      record_type: album.record_type || null,

      nb_tracks:
        Number.isSafeInteger(album.nb_tracks) && album.nb_tracks >= 0
          ? album.nb_tracks
          : null,

      duration:
        Number.isSafeInteger(album.duration) && album.duration >= 0
          ? album.duration
          : null,

      fans:
        Number.isSafeInteger(album.fans) && album.fans >= 0 ? album.fans : null,

      release_date: validateReleaseDate(album.release_date),

      explicit_lyrics:
        typeof album.explicit_lyrics === "boolean"
          ? album.explicit_lyrics
          : null,
    };
  });

  return uniqueBy(normalized, "deezer_id");
}

// ==========================================
// NORMALISATION : TRACKS
// ==========================================

function normalizeTracks(tracks) {
  const normalized = tracks.map((track) => {
    if (typeof track.title !== "string" || !track.title.trim()) {
      throw new Error(`Titre manquant pour le morceau ${track.id}.`);
    }

    const title = track.title.trim();

    const titleShort =
      typeof track.title_short === "string" && track.title_short.trim()
        ? track.title_short.trim()
        : title;

    return {
      deezer_id: validateDeezerId(track.id, "track.id"),

      // Identifiants Deezer pour les correspondances SQL
      artist_deezer_id:
        track.artist?.id != null
          ? validateDeezerId(track.artist.id, `track ${track.id} artist.id`)
          : null,

      album_deezer_id:
        track.album?.id != null
          ? validateDeezerId(track.album.id, `track ${track.id} album.id`)
          : null,

      // Titres
      title,

      title_short: titleShort,

      title_version:
        typeof track.title_version === "string" && track.title_version.trim()
          ? track.title_version.trim()
          : null,

      title_normalized: titleShort
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ""),

      // Métadonnées
      isrc: track.isrc || null,

      duration:
        Number.isSafeInteger(track.duration) && track.duration >= 0
          ? track.duration
          : null,

      track_position:
        Number.isSafeInteger(track.track_position) && track.track_position >= 0
          ? track.track_position
          : null,

      disk_number:
        Number.isSafeInteger(track.disk_number) && track.disk_number >= 0
          ? track.disk_number
          : null,

      release_date: validateReleaseDate(track.release_date),

      explicit_lyrics:
        typeof track.explicit_lyrics === "boolean"
          ? track.explicit_lyrics
          : null,

      // Popularité Deezer
      deezer_rank:
        Number.isSafeInteger(track.rank) && track.rank >= 0 ? track.rank : null,
    };
  });

  return uniqueBy(normalized, "deezer_id");
}

// ==========================================
// NORMALISATION : TRACKS & ARTISTS
// ==========================================

function normalizeTrackArtists(tracks) {
  const normalized = [];

  for (const track of tracks) {
    const trackDeezerId = validateDeezerId(track.id, "track.id");

    if (!Array.isArray(track.contributors)) {
      continue;
    }

    const seenArtists = new Set();

    const contributors = track.contributors
      .filter((contributor) => contributor.type === "artist")
      .map((contributor) => ({
        deezer_id: validateDeezerId(
          contributor.id,
          `track ${track.id} contributor.id`,
        ),
        role: contributor.role === "Main" ? "Main" : "Featured",
      }))
      .filter((contributor) => {
        if (seenArtists.has(contributor.deezer_id)) {
          return false;
        }

        seenArtists.add(contributor.deezer_id);
        return true;
      });

    contributors.forEach((contributor, index) => {
      normalized.push({
        track_deezer_id: trackDeezerId,
        artist_deezer_id: contributor.deezer_id,
        role: contributor.role,
        position: index,
      });
    });
  }

  return normalized;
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

async function upsertBatches(
  supabase,
  table,
  rows,
  conflict,
  ignoreDuplicates = false,
) {
  for (const [index, batch] of chunks(rows).entries()) {
    const { error } = await supabase.from(table).upsert(batch, {
      onConflict: conflict,
      ignoreDuplicates,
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
  // CONSTRUIT UN MAPPING ENTRE DEEZER ID ET ID SQL INTERNE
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
  // RECUPERER ID INTERNE A PARTIR ID DEEZER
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

    const genres = getGenres(album);

    console.log("Album :", album.title);
    console.log("Genre principal Deezer :", album.genre_id);
    console.log("Genres récupérés :", genres);

    for (const genre of genres) {
      const genreId = getInternalId(genreMap, genre.id, "Genre");

      associations.push({
        album_id: albumId,
        genre_id: genreId,
        is_primary: Number(genre.id) === Number(album.genre_id),
      });
    }
  }

  return uniqueBy(
    associations,
    (association) => `${association.album_id}_${association.genre_id}`,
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

  const artists = normalizeArtists(catalog.contributors);

  const albums = normalizeAlbums(catalog.albums);
  const genres = extractGenres(catalog.albums);

  const tracks = normalizeTracks(catalog.tracks);
  const tracksArtists = normalizeTrackArtists(catalog.tracks);

  console.log("\nDonnées détectées :");
  console.log(`Artistes : ${artists.length}`);
  console.log(`Albums : ${albums.length}`);
  console.log(`Genres : ${genres.length}`);
  console.log(`Morceaux : ${tracks.length}`);

  // 3. Vérification des relations

  const artistIds = new Set(artists.map((artist) => artist.deezer_id));

  const albumIds = new Set(albums.map((album) => album.deezer_id));

  // ARTISTE PRINCIPAL DE CHAQUE ALBUM EXISTE DANS ARTISTES IDENTIFIES
  for (const album of albums) {
    if (!artistIds.has(album.artist_deezer_id)) {
      throw new Error(
        `Artiste ${album.artist_deezer_id} absent du JSON pour l'album ${album.deezer_id}.`,
      );
    }
  }

  // ARTISTE PRINCIPAL + ALBUM DE CHAQUE MORCEAU EXISTE DANS LES LISTES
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

    // AJOUT TCHECKING SUR CONTRIBUTORS

    // AJOUT TCHECKING SUR GENRES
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

  // Ajout de l'ID interne de l'artiste
  const albumsToInsert = albums.map((album) => {
    const artistId = artistMap.get(album.artist_deezer_id);

    if (!artistId) {
      throw new Error(`Artiste introuvable pour l'album ${album.deezer_id}`);
    }

    const { artist_deezer_id, ...albumData } = album;

    return {
      ...albumData,
      artist_id: artistId,
    };
  });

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

  // Ajout de l'ID interne de l'artiste & album
  const tracksToInsert = tracks.map((track) => {
    const artistId = artistMap.get(track.artist_deezer_id);
    const albumId = albumMap.get(track.album_deezer_id);

    if (!albumId || !artistId) {
      throw new Error(
        `Association introuvable : album ${track.album_deezer_id}, artist ${track.artist_deezer_id}`,
      );
    }

    const { artist_deezer_id, album_deezer_id, ...trackData } = track;

    return {
      ...trackData,
      artist_id: artistId,
      album_id: albumId,
    };
  });

  await upsertBatches(supabase, "tracks", tracksToInsert, "deezer_id");

  const trackMap = await fetchIdMap(
    supabase,
    "tracks",
    tracks.map((track) => track.deezer_id),
  );

  if (trackMap.size !== tracks.length) {
    throw new Error("Certains morceaux n'ont pas été retrouvés.");
  }

  // 9. Tracks Contributors

  console.log("\nIMPORT DES CONTRIBUTORS");

  const tracksArtistToInsert = tracksArtists.map((item) => {
    const trackId = trackMap.get(item.track_deezer_id);
    const artistId = artistMap.get(item.artist_deezer_id);

    if (!artistId || !trackId) {
      throw new Error(
        `Association introuvable : artist ${item.artist_deezer_id}, track ${item.track_deezer_id}`,
      );
    }

    const { track_deezer_id, artist_deezer_id, ...tracksArtistData } = item;

    return {
      ...tracksArtistData,
      track_id: trackId,
      artist_id: artistId,
    };
  });

  await upsertBatches(
    supabase,
    "track_artists",
    tracksArtistToInsert,
    "track_id, artist_id",
  );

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

  console.log("\nIMPORT DES ASSOCIATIONS GENRES-ALBUM");

  const associations = buildAlbumGenres(catalog.albums, albumMap, genreMap);

  await upsertBatches(
    supabase,
    "album_genres",
    associations,
    "album_id, genre_id",
  );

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
