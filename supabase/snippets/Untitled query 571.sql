SELECT
    id,
    name,
    slug,
    length(slug) AS slug_length,
    is_active
FROM public.themes
ORDER BY name;