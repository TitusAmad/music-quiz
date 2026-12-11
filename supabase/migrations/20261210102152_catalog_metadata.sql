
CREATE OR REPLACE FUNCTION public.get_catalog_metadata()
RETURNS JSON
LANGUAGE sql
STABLE
AS $$
    SELECT json_build_object(
        'genres',
        (
            SELECT COALESCE(
                json_agg(
                    json_build_object(
                        'id', genre_data.id,
                        'name', genre_data.name,
                        'minYear', genre_data.min_year,
                        'maxYear', genre_data.max_year,
                        'availableYears', genre_data.available_years
                    )
                    ORDER BY genre_data.name
                ),
                '[]'::json
            )
            FROM (
                SELECT
                    g.id,
                    g.name,
                    MIN(t.release_year) AS min_year,
                    MAX(t.release_year) AS max_year,
                    ARRAY_AGG(
                        DISTINCT t.release_year
                        ORDER BY t.release_year
                    ) AS available_years
                FROM public.genres g
                JOIN public.album_genres ag
                    ON ag.genre_id = g.id
                JOIN public.tracks t
                    ON t.album_id = ag.album_id
                WHERE t.quiz_eligible = TRUE
                    ---A SUPP SI ON VEUT LES TITRES SANS DATE
                  AND t.release_year IS NOT NULL
                GROUP BY g.id, g.name
            ) genre_data
        ),
        'yearRange',
        (
            SELECT json_build_object(
                'min', MIN(release_year),
                'max', MAX(release_year)
            )
            FROM public.tracks
            WHERE quiz_eligible = TRUE
              AND release_year IS NOT NULL
        )
    );
$$;
