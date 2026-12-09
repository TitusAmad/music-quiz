-- ==========================================
-- Before SUPPRESSION DES ANCIENNES TABLES
-- ==========================================

DROP TABLE IF EXISTS public.track_themes;
DROP TABLE IF EXISTS public.themes;

DROP TABLE IF EXISTS public.tracks;
DROP TABLE IF EXISTS public.albums;
DROP TABLE IF EXISTS public.artists;

-- ==========================================
-- 1. ARTISTS
-- ==========================================

CREATE TABLE public.artists (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deezer_id BIGINT NOT NULL UNIQUE,

    name TEXT NOT NULL,

    -- Images
    picture_url TEXT,
    picture_small_url TEXT,
    picture_medium_url TEXT,
    picture_big_url TEXT,
    picture_xl_url TEXT,

    -- Deezer metadata
    link_url TEXT,
    tracklist_url TEXT,
    nb_album INTEGER CHECK (nb_album >= 0),
    nb_fan BIGINT CHECK (nb_fan >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ==========================================
-- 2. ALBUMS
-- ==========================================

CREATE TABLE public.albums (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deezer_id BIGINT NOT NULL UNIQUE,

    artist_id BIGINT REFERENCES public.artists(id)
        ON DELETE SET NULL,

    title TEXT NOT NULL,

    -- Covers
    cover_url TEXT,
    cover_small_url TEXT,
    cover_medium_url TEXT,
    cover_big_url TEXT,
    cover_xl_url TEXT,

    -- Album metadata
    label TEXT,
    upc TEXT,

    nb_tracks INTEGER CHECK (nb_tracks >= 0),
    duration INTEGER CHECK (duration >= 0),
    fans BIGINT CHECK (fans >= 0),

    release_date DATE,

    record_type TEXT,
    explicit_lyrics BOOLEAN,

    link_url TEXT,
    tracklist_url TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ==========================================
-- 3. TRACKS
-- ==========================================

CREATE TABLE public.tracks (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deezer_id BIGINT NOT NULL UNIQUE,

    artist_id BIGINT REFERENCES public.artists(id)
        ON DELETE SET NULL,

    album_id BIGINT REFERENCES public.albums(id)
        ON DELETE SET NULL,

    title TEXT NOT NULL,

    -- Track metadata
    duration INTEGER CHECK (duration >= 0),
    track_position INTEGER CHECK (track_position >= 0),
    disk_number INTEGER CHECK (disk_number >= 0),

    rank BIGINT CHECK (rank >= 0),

    release_date DATE,

    -- Contributors
    contributors JSONB NOT NULL DEFAULT '[]'::JSONB,

    -- External metadata
    isrc TEXT,
    preview_url TEXT,
    link_url TEXT,

    explicit_lyrics BOOLEAN,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT tracks_contributors_array
        CHECK (jsonb_typeof(contributors) = 'array')
);


-- ==========================================
-- 4. GENRES
-- ==========================================

CREATE TABLE public.genres (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    deezer_id BIGINT NOT NULL UNIQUE,

    name TEXT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 5. ALBUMS GENRES
-- ==========================================

CREATE TABLE public.album_genres (
    album_id BIGINT NOT NULL
        REFERENCES public.albums(id) ON DELETE CASCADE,

    genre_id BIGINT NOT NULL
        REFERENCES public.genres(id) ON DELETE CASCADE,

    PRIMARY KEY (album_id, genre_id)
);

-- ==========================================
-- 6. INDEXES
-- ==========================================

-- Albums
CREATE INDEX idx_albums_artist
ON public.albums(artist_id);

CREATE INDEX idx_albums_release_date
ON public.albums(release_date DESC);

-- Tracks
CREATE INDEX idx_tracks_artist
ON public.tracks(artist_id);

CREATE INDEX idx_tracks_album
ON public.tracks(album_id);

CREATE INDEX idx_tracks_rank
ON public.tracks(rank DESC);

CREATE INDEX idx_tracks_release_date
ON public.tracks(release_date DESC);

CREATE INDEX idx_tracks_album_position
ON public.tracks(album_id, disk_number, track_position);

CREATE INDEX idx_tracks_isrc
ON public.tracks(isrc)
WHERE isrc IS NOT NULL;


-- Genres
CREATE INDEX idx_album_genres_genre
ON public.album_genres(genre_id);


-- ==========================================
-- 7. AUTOMATIC UPDATED_AT
-- ==========================================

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
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


CREATE TRIGGER update_albums_updated_at
BEFORE UPDATE ON public.albums
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


CREATE TRIGGER update_tracks_updated_at
BEFORE UPDATE ON public.tracks
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


-- ==========================================
-- 8. ROW LEVEL SECURITY
-- ==========================================

ALTER TABLE public.artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.album_genres ENABLE ROW LEVEL SECURITY;