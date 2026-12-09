
-- ==========================================
-- 1. ARTISTS
-- ==========================================

CREATE TABLE public.artists (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    deezer_id BIGINT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    picture_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
    cover_url TEXT,
    release_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
    duration INTEGER CHECK (duration >= 0),
    preview_url TEXT,
    rank INTEGER CHECK (rank >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 4. THEMES
-- ==========================================

CREATE TABLE public.themes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- 5. TRACK_THEMES
-- ==========================================

CREATE TABLE public.track_themes (
    track_id BIGINT NOT NULL
        REFERENCES public.tracks(id) ON DELETE CASCADE,
    theme_id BIGINT NOT NULL
        REFERENCES public.themes(id) ON DELETE CASCADE,
    PRIMARY KEY (track_id, theme_id)
);

-- ==========================================
-- INDEXES
-- ==========================================

CREATE INDEX idx_tracks_artist
ON public.tracks(artist_id);

CREATE INDEX idx_tracks_album
ON public.tracks(album_id);

CREATE INDEX idx_tracks_rank
ON public.tracks(rank DESC);

CREATE INDEX idx_albums_artist
ON public.albums(artist_id);

CREATE INDEX idx_track_themes_theme
ON public.track_themes(theme_id);

-- ==========================================
-- AUTOMATIC UPDATED_AT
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

CREATE TRIGGER update_tracks_updated_at
BEFORE UPDATE ON public.tracks
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- ==========================================
-- ROW LEVEL SECURITY
-- ==========================================

ALTER TABLE public.artists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_themes ENABLE ROW LEVEL SECURITY;
