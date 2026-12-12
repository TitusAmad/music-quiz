
CREATE OR REPLACE FUNCTION public.get_game_tracks(
    p_genre_ids BIGINT[],
    p_year_min INTEGER,
    p_year_max INTEGER,
    p_question_count INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$

DECLARE
    v_pivot DOUBLE PRECISION := random();
    v_requested_count INTEGER := GREATEST(
        COALESCE(p_question_count, 0),
        0
    );
    v_tracks JSONB;
    v_returned_count INTEGER;

BEGIN

    -- ======================================================
    -- 1. Sélection des morceaux
    -- ======================================================

    WITH first_batch AS MATERIALIZED (

        -- Première partie : random_key supérieur au pivot

        SELECT
            t.id,
            t.random_key

        FROM public.tracks t

        INNER JOIN public.albums a
            ON a.id = t.album_id

        WHERE
            t.quiz_eligible = TRUE
            AND a.release_year BETWEEN p_year_min AND p_year_max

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

            AND t.random_key >= v_pivot

        ORDER BY t.random_key

        LIMIT v_requested_count
    ),

    second_batch AS MATERIALIZED (

        -- Complément si la première partie est insuffisante

        SELECT
            t.id,
            t.random_key

        FROM public.tracks t

        INNER JOIN public.albums a
            ON a.id = t.album_id

        WHERE
            t.quiz_eligible = TRUE
            AND a.release_year BETWEEN p_year_min AND p_year_max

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

            AND t.random_key < v_pivot

        ORDER BY t.random_key

        LIMIT GREATEST(
            v_requested_count - (
                SELECT COUNT(*) FROM first_batch
            ),
            0
        )
    ),

    selected_tracks AS (

        SELECT id, random_key
        FROM first_batch

        UNION ALL

        SELECT id, random_key
        FROM second_batch
    ),

    numbered_tracks AS (

        SELECT
            id,
            ROW_NUMBER() OVER (
                ORDER BY
                    CASE
                        WHEN random_key >= v_pivot THEN 0
                        ELSE 1
                    END,
                    random_key
            ) AS selection_order

        FROM selected_tracks
    )

    -- ======================================================
    -- 2. Construction des objets métier
    -- ======================================================

    SELECT
        COALESCE(
            jsonb_agg(

                jsonb_build_object(

                    -- ======================================
                    -- ARTISTE PRINCIPAL
                    -- ======================================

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

                    -- ======================================
                    -- ALBUM
                    -- ======================================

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
                    END,

                    -- ======================================
                    -- TRACK
                    -- ======================================

                    'track',
                    jsonb_build_object(
                        'id', t.id,
                        'deezer_id', t.deezer_id,
                        'artist_id', t.artist_id,
                        'album_id', t.album_id,
                        'title', t.title,
                        'title_short', t.title_short,
                        'title_normalized', t.title_normalized,
                        'duration', t.duration,
                        'track_position', t.track_position,
                        'release_date', t.release_date,
                        'release_year', t.release_year,
                        'deezer_rank', t.deezer_rank,
                        'difficulty_tier', t.difficulty_tier,

                        'artists',
                        (
                            SELECT COALESCE(
                                jsonb_agg(
                                    jsonb_build_object(
                                        'artiste_id', ta.artist_id,
                                        'role', ta.role
                                    )
                                    ORDER BY
                                        ta.position,
                                        ta.artist_id
                                ),
                                '[]'::JSONB
                            )

                            FROM public.track_artists ta

                            WHERE ta.track_id = t.id
                        )
                    )
                )

                ORDER BY nt.selection_order

            ),
            '[]'::JSONB
        )

    INTO v_tracks

    FROM numbered_tracks nt

    INNER JOIN public.tracks t
        ON t.id = nt.id

    LEFT JOIN public.artists ar
        ON ar.id = t.artist_id

    LEFT JOIN public.albums al
        ON al.id = t.album_id;


    -- ======================================================
    -- 3. Calcul des compteurs
    -- ======================================================

    v_returned_count := jsonb_array_length(v_tracks);


    -- ======================================================
    -- 4. Retour
    -- ======================================================

    RETURN jsonb_build_object(
        'tracks', v_tracks,
        'requested_count', v_requested_count,
        'returned_count', v_returned_count,
        'complete', v_returned_count = v_requested_count
    );

END;

$function$;


-- ==========================================================
-- 5. Sécurisation de l'accès RPC
-- ==========================================================

REVOKE ALL ON FUNCTION public.get_game_tracks(
    BIGINT[],
    INTEGER,
    INTEGER,
    INTEGER
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_game_tracks(
    BIGINT[],
    INTEGER,
    INTEGER,
    INTEGER
) TO service_role;


COMMENT ON FUNCTION public.get_game_tracks(
    BIGINT[],
    INTEGER,
    INTEGER,
    INTEGER
) IS 'Récupère aléatoirement les morceaux éligibles correspondant aux genres et années demandés pour une partie.';
