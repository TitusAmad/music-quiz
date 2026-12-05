import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const catalogPath = path.join(rootDir, "src/features/music/data/tracks.json");

const audioDirectory = path.join(rootDir, "public/audio");

const errors = [];
const warnings = [];

const artistRegistry = new Map();
const artistNames = new Map();
const trackIds = new Set();
const audioUrls = new Set();

function error(message) {
  errors.push(message);
}

function warning(message) {
  warnings.push(message);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// 1. Vérification du catalogue JSON
if (!fs.existsSync(catalogPath)) {
  console.error("❌ Catalogue introuvable :", catalogPath);
  process.exit(1);
}

let tracks;

try {
  tracks = JSON.parse(fs.readFileSync(catalogPath, "utf-8"));
} catch {
  console.error("❌ Le fichier tracks.json contient un JSON invalide.");
  process.exit(1);
}

if (!Array.isArray(tracks)) {
  console.error("❌ Le catalogue doit être un tableau.");
  process.exit(1);
}

// 2. Vérification de chaque morceau
for (const [index, track] of tracks.entries()) {
  const label = `Morceau ligne ${index + 1}`;

  if (!track || typeof track !== "object" || Array.isArray(track)) {
    error(`${label} : entrée invalide.`);
    continue;
  }

  // Track ID
  if (!isNonEmptyString(track.id)) {
    error(`${label} : ID manquant.`);
  } else if (trackIds.has(track.id)) {
    error(`${track.id} : identifiant de morceau en doublon.`);
  } else {
    trackIds.add(track.id);
  }

  // Métadonnées
  for (const field of ["title", "album", "audioUrl"]) {
    if (!isNonEmptyString(track[field])) {
      error(`${track.id ?? label} : champ ${field} manquant.`);
    }
  }

  if (
    !Number.isInteger(track.releaseYear) ||
    track.releaseYear < 1900 ||
    track.releaseYear > new Date().getFullYear()
  ) {
    error(`${track.id ?? label} : année de sortie invalide.`);
  }

  // Artistes
  if (!Array.isArray(track.artists) || track.artists.length === 0) {
    error(`${track.id ?? label} : aucun artiste renseigné.`);
    continue;
  }

  let mainArtists = 0;
  const trackArtistIds = new Set();

  for (const artist of track.artists) {
    if (!artist || typeof artist !== "object") {
      error(`${track.id} : entrée artiste invalide.`);
      continue;
    }

    const { artistId, name, role } = artist;

    if (!isNonEmptyString(artistId) || !isNonEmptyString(name)) {
      error(`${track.id} : artistId ou nom manquant.`);
      continue;
    }

    if (trackArtistIds.has(artistId)) {
      error(`${track.id} : artiste ${artistId} présent plusieurs fois.`);
    }

    trackArtistIds.add(artistId);

    if (role === "main") {
      mainArtists++;
    } else if (role !== "featured") {
      error(`${track.id} : rôle invalide pour ${name} (${role}).`);
    }

    // Un ID doit toujours correspondre au même nom
    const normalizedName = name.trim().normalize("NFC").toLowerCase();

    if (artistRegistry.has(artistId)) {
      const existingName = artistRegistry.get(artistId);

      if (existingName !== normalizedName) {
        error(
          `${artistId} : associé à plusieurs noms (${existingName} / ${name}).`,
        );
      }
    } else {
      artistRegistry.set(artistId, normalizedName);
    }

    // Un même nom ne doit pas avoir plusieurs IDs
    if (artistNames.has(normalizedName)) {
      const existingId = artistNames.get(normalizedName);

      if (existingId !== artistId) {
        error(
          `${name} : possède plusieurs identifiants (${existingId} / ${artistId}).`,
        );
      }
    } else {
      artistNames.set(normalizedName, artistId);
    }
  }

  if (mainArtists !== 1) {
    error(
      `${track.id} : exactement un artiste principal attendu, ${mainArtists} trouvé(s).`,
    );
  }

  // 3. Vérification du fichier audio
  if (isNonEmptyString(track.audioUrl)) {
    if (
      !track.audioUrl.startsWith("/audio/") ||
      !track.audioUrl.endsWith(".mp3") ||
      track.audioUrl.includes("..") ||
      track.audioUrl.includes("\\")
    ) {
      error(`${track.id} : chemin audio invalide (${track.audioUrl}).`);
    } else {
      if (audioUrls.has(track.audioUrl)) {
        warning(
          `${track.id} : fichier audio déjà utilisé (${track.audioUrl}).`,
        );
      }

      audioUrls.add(track.audioUrl);

      const fileName = track.audioUrl.slice("/audio/".length);
      const filePath = path.join(audioDirectory, fileName);

      if (!fs.existsSync(filePath)) {
        error(`${track.id} : fichier audio introuvable (${track.audioUrl}).`);
      }
    }
  }
}

// 4. Résultat
console.log("\n🎵 MUSIC QUIZ — VALIDATION DU CATALOGUE\n");

console.log(`Morceaux : ${trackIds.size}`);
console.log(`Artistes : ${artistRegistry.size}`);
console.log(
  `Associations artiste/morceau : ${tracks.reduce(
    (total, track) =>
      total + (Array.isArray(track?.artists) ? track.artists.length : 0),
    0,
  )}`,
);

if (warnings.length > 0) {
  console.log("\n⚠️ AVERTISSEMENTS");

  warnings.forEach((message) => console.log(`- ${message}`));
}

if (errors.length > 0) {
  console.log("\n❌ ERREURS");

  errors.forEach((message) => console.log(`- ${message}`));

  console.log(`\n${errors.length} erreur(s) détectée(s).`);
  process.exitCode = 1;
} else {
  console.log("\n✅ Catalogue valide !");
  console.log("Aucune incohérence détectée.");
}
