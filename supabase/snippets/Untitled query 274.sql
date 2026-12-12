SELECT public.get_game_tracks(
    ARRAY[1, 2, 3]::BIGINT[],
    1990,
    2020,
    1000
);