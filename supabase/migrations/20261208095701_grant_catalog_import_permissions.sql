GRANT SELECT, INSERT, UPDATE
ON public.artists, public.albums, public.tracks
TO service_role;

GRANT SELECT
ON public.themes
TO service_role;

GRANT SELECT, INSERT
ON public.track_themes
TO service_role;