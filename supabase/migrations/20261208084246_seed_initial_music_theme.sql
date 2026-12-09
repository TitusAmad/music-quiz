INSERT INTO public.themes (
    name,
    slug,
    description,
    is_active
)
VALUES (
    'Hits populaires',
    'hits-populaires',
    'Sélection de morceaux populaires issus du classement Deezer',
    TRUE
)
ON CONFLICT (slug) DO NOTHING;