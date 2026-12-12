-- ==========================================================
-- SCHEMA QUIZ MUSICAL (Supabase / PostgreSQL)
-- ==========================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- ==========================================================
-- 0. SUPPRESSION DES ANCIENNES TABLES
-- ==========================================================

DROP TABLE IF EXISTS
    public.album_genres, public.track_artists, public.genres,
    public.tracks, public.albums, public.artists,
    public.track_themes, public.themes
CASCADE;

-- ==========================================================
-- 1. ARTISTS
-- Images : URL = https://cdn-images.dzcdn.net/images/artist/{picture_md5}/{N}x{N}-000000-80-0-0.jpg
-- (tailles disponibles : 56, 250, 500, 1000)
-- ==========================================================

CREATE TABLE public.artists (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deezer_id        BIGINT NOT NULL UNIQUE,

    name             TEXT NOT NULL,
    name_normalized  TEXT NOT NULL,          -- minuscules, sans accents/ponctuation (calculé à l'import)

    picture_md5      TEXT,
    nb_fan           BIGINT CHECK (nb_fan >= 0),

    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================================
-- 2. ALBUMS
-- Covers : URL = https://cdn-images.dzcdn.net/images/cover/{cover_md5}/{N}x{N}-000000-80-0-0.jpg
-- ==========================================================

CREATE TABLE public.albums (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deezer_id        BIGINT NOT NULL UNIQUE,

    artist_id        BIGINT REFERENCES public.artists(id) ON DELETE SET NULL,

    title            TEXT NOT NULL,
    cover_md5        TEXT,

    label            TEXT,
    upc              TEXT,
    record_type      TEXT,                   -- album / single / ep / compile
    nb_tracks        INTEGER CHECK (nb_tracks >= 0),
    duration         INTEGER CHECK (duration >= 0),   -- secondes
    fans             BIGINT  CHECK (fans >= 0),
    release_date     DATE,
    release_year     SMALLINT GENERATED ALWAYS AS (EXTRACT(YEAR FROM release_date)::SMALLINT) STORED,
    explicit_lyrics  BOOLEAN,

    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================================
-- 3. TRACKS
-- Pas de preview_url ni track_token : ils expirent (URL signée).
-- À récupérer à la volée via GET /track/{deezer_id}.
-- ==========================================================

CREATE TABLE public.tracks (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deezer_id        BIGINT NOT NULL UNIQUE,

    artist_id        BIGINT REFERENCES public.artists(id) ON DELETE SET NULL,  -- artiste principal
    album_id         BIGINT REFERENCES public.albums(id)  ON DELETE SET NULL,

    -- Titres
    title            TEXT NOT NULL,          -- titre complet Deezer
    title_short      TEXT,                   -- sans "(feat. ...)"
    title_version    TEXT,                   -- "Remastered", "Live"...
    title_normalized TEXT NOT NULL,          -- basé sur title_short, normalisé (calculé à l'import)

    -- Métadonnées
    isrc             TEXT,
    duration         INTEGER  CHECK (duration >= 0),          -- secondes
    track_position   SMALLINT CHECK (track_position >= 0),
    disk_number      SMALLINT CHECK (disk_number >= 0),
    release_date     DATE,
    release_year     SMALLINT GENERATED ALWAYS AS (EXTRACT(YEAR FROM release_date)::SMALLINT) STORED,
    explicit_lyrics  BOOLEAN,

    -- Jeu
    deezer_rank      BIGINT CHECK (deezer_rank >= 0),
    difficulty_tier  SMALLINT CHECK (difficulty_tier BETWEEN 1 AND 5),  -- 5 = très populaire = facile (recalculé après import)
    quiz_eligible    BOOLEAN NOT NULL DEFAULT TRUE,           -- lisible ET version retenue pour un ISRC donné
    random_key       DOUBLE PRECISION NOT NULL DEFAULT random(),

    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================================
-- 4. TRACK_ARTISTS (principal + featurings)
-- ==========================================================

CREATE TABLE public.track_artists (
    track_id   BIGINT NOT NULL REFERENCES public.tracks(id)  ON DELETE CASCADE,
    artist_id  BIGINT NOT NULL REFERENCES public.artists(id) ON DELETE CASCADE,
    role       TEXT NOT NULL DEFAULT 'Main',   -- Main / Featured
    position   SMALLINT NOT NULL DEFAULT 0,

    PRIMARY KEY (track_id, artist_id)
);

-- ==========================================================
-- 5. GENRES + ALBUM_GENRES
-- ==========================================================

CREATE TABLE public.genres (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deezer_id   BIGINT NOT NULL UNIQUE,
    name        TEXT NOT NULL,

    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.album_genres (
    album_id    BIGINT NOT NULL REFERENCES public.albums(id) ON DELETE CASCADE,
    genre_id    BIGINT NOT NULL REFERENCES public.genres(id) ON DELETE CASCADE,
    is_primary  BOOLEAN NOT NULL DEFAULT FALSE,   -- genre_id principal de l'album chez Deezer

    PRIMARY KEY (album_id, genre_id)
);

-- ==========================================================
-- 6. INDEXES
-- ==========================================================

-- Artists (recherche / validation par nom)
CREATE INDEX idx_artists_name_trgm
    ON public.artists USING GIN (name_normalized extensions.gin_trgm_ops);

-- Albums
CREATE INDEX idx_albums_artist       ON public.albums(artist_id);
CREATE INDEX idx_albums_release_date ON public.albums(release_date DESC);
CREATE INDEX idx_albums_release_year ON public.albums(release_year) WHERE release_year IS NOT NULL;

-- Tracks : index partiels sur les titres jouables uniquement
CREATE INDEX idx_tracks_artist
    ON public.tracks(artist_id) WHERE quiz_eligible;

CREATE INDEX idx_tracks_album_position
    ON public.tracks(album_id, disk_number, track_position);

CREATE INDEX idx_tracks_year
    ON public.tracks(release_year) WHERE quiz_eligible;

CREATE INDEX idx_tracks_difficulty
    ON public.tracks(difficulty_tier, release_year) WHERE quiz_eligible;

CREATE INDEX idx_tracks_random
    ON public.tracks(random_key) WHERE quiz_eligible;

CREATE INDEX idx_tracks_isrc
    ON public.tracks(isrc) WHERE isrc IS NOT NULL;

-- Track_artists (recherche "tous les titres de l'artiste X, principal ou feat.")
CREATE INDEX idx_track_artists_artist
    ON public.track_artists(artist_id, role);

-- Genres
CREATE INDEX idx_album_genres_genre
    ON public.album_genres(genre_id, album_id);

-- ==========================================================
-- 7. UPDATED_AT AUTOMATIQUE
-- ==========================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER update_artists_updated_at
BEFORE UPDATE ON public.artists
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER update_albums_updated_at
BEFORE UPDATE ON public.albums
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER update_tracks_updated_at
BEFORE UPDATE ON public.tracks
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER update_genres_updated_at
BEFORE UPDATE ON public.genres
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==========================================================
-- 8. ROW LEVEL SECURITY
-- Volontairement SANS policy : les données (réponses du quiz) ne sont
-- pas lisibles directement par les joueurs. Seul le service_role (import)
-- et, plus tard, des fonctions SECURITY DEFINER y accèderont.
-- ==========================================================

ALTER TABLE public.artists           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.albums            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracks            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_artists     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.genres            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.album_genres      ENABLE ROW LEVEL SECURITY;

-- ==========================================================
-- 9. ACCESS
-- ==========================================================

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.artists, public.albums, public.tracks, public.track_artists,
   public.genres, public.album_genres
TO service_role;

REVOKE ALL
ON public.artists, public.albums, public.tracks, public.track_artists,
   public.genres, public.album_genres
FROM anon, authenticated;