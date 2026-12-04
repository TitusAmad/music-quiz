
CREATE OR REPLACE FUNCTION public.lookup_email_by_username(
  p_username TEXT
)
RETURNS TEXT
LANGUAGE SQL
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.email
  FROM auth.users AS u
  INNER JOIN public.profiles AS p
    ON p.id = u.id
  WHERE LOWER(p.username) = LOWER(p_username)
  LIMIT 1;
$$;

-- Interdire l'accès aux utilisateurs classiques
REVOKE ALL ON FUNCTION
  public.lookup_email_by_username(TEXT)
FROM PUBLIC, anon, authenticated;

-- Autoriser uniquement le rôle serveur
GRANT EXECUTE ON FUNCTION
  public.lookup_email_by_username(TEXT)
TO service_role;
