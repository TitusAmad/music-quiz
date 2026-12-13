
CREATE OR REPLACE FUNCTION public.get_catalog_disco(
    p_genre_ids BIGINT[],
    p_year_min INTEGER,
    p_year_max INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$

DECLARE
    v_disco JSONB;

BEGIN

    -- ======================================================
    -- 1. Sélection des albums
    -- ======================================================

    WITH selected_albums AS MATERIALIZED (

        SELECT
            a.id

        FROM public.albums a

        WHERE
            a.release_year BETWEEN p_year_min AND p_year_max

            AND (
                COALESCE(cardinality(p_genre_ids), 0) = 0

                OR EXISTS (
                    SELECT 1
                    FROM public.album_genres ag
                    WHERE
                        ag.album_id = a.id
                        AND ag.genre_id = ANY(p_genre_ids)
                )
            )
    )

    -- ======================================================
    -- 2. Construction des objets métier
    -- ======================================================

    SELECT
        COALESCE(
            jsonb_agg(

                jsonb_build_object(

                    -- ARTISTE PRINCIPAL

                    'artist',
                    CASE
                        WHEN ar.id IS NULL THEN NULL
                        ELSE jsonb_build_object(
                            'id', ar.id,
                            'deezer_id', ar.deezer_id,
                            'name', ar.name,
                            'name_normalized', ar.name_normalized,
                            'picture_md5', ar.picture_md5
                        )
                    END,

                    -- ALBUM

                    'album',
                    CASE
                        WHEN al.id IS NULL THEN NULL
                        ELSE jsonb_build_object(
                            'id', al.id,
                            'deezer_id', al.deezer_id,
                            'artist_id', al.artist_id,
                            'title', al.title,
                            'cover_md5', al.cover_md5,
                            'label', al.label,
                            'nb_tracks', al.nb_tracks,
                            'duration', al.duration,
                            'fans', al.fans,
                            'release_date', al.release_date,
                            'release_year', al.release_year,

                            'genres',
                            (
                                SELECT COALESCE(
                                    jsonb_agg(
                                        jsonb_build_object(
                                            'genreId', g.id,
                                            'nomGenre', g.name,
                                            'genrePrimaire', ag.is_primary
                                        )
                                        ORDER BY
                                            ag.is_primary DESC,
                                            g.name
                                    ),
                                    '[]'::JSONB
                                )

                                FROM public.album_genres ag

                                INNER JOIN public.genres g
                                    ON g.id = ag.genre_id

                                WHERE ag.album_id = al.id
                            )
                        )
                    END
                )

                ORDER BY
                    al.release_year DESC,
                    al.title ASC
            ),
            '[]'::JSONB
        )

    INTO v_disco

    FROM selected_albums sa

    INNER JOIN public.albums al
        ON al.id = sa.id

    LEFT JOIN public.artists ar
        ON ar.id = al.artist_id;

    -- ======================================================
    -- 3. Retour
    -- ======================================================

    RETURN v_disco;

END;

$function$;


-- ==========================================================
-- 4. Sécurisation de l'accès RPC
-- ==========================================================

REVOKE ALL ON FUNCTION public.get_catalog_disco(
    BIGINT[],
    INTEGER,
    INTEGER
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_catalog_disco(
    BIGINT[],
    INTEGER,
    INTEGER
) TO service_role;


COMMENT ON FUNCTION public.get_catalog_disco(
    BIGINT[],
    INTEGER,
    INTEGER
) IS 'Récupère la discographie éligible correspondant aux genres et années demandés pour une partie.';
