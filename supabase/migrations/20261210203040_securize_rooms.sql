
-- =====================================================
-- 1. SECURITY HELPER: CHECK ROOM MEMBERSHIP
-- =====================================================

CREATE OR REPLACE FUNCTION public.is_room_member(
  p_room_id UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.game_room_players grp
    WHERE grp.room_id = p_room_id
      AND grp.profile_id = (SELECT auth.uid())
  );
$$;


-- =====================================================
-- 2. SECURITY HELPER: CHECK PROFILE VISIBILITY
-- =====================================================

CREATE OR REPLACE FUNCTION public.can_view_room_profile(
  p_profile_id UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.game_room_players mine
    JOIN public.game_room_players other
      ON other.room_id = mine.room_id
    WHERE mine.profile_id = (SELECT auth.uid())
      AND other.profile_id = p_profile_id
  );
$$;


-- =====================================================
-- 3. FUNCTION PERMISSIONS
-- =====================================================

REVOKE ALL ON FUNCTION public.is_room_member(UUID)
FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.can_view_room_profile(UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_room_member(UUID)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.can_view_room_profile(UUID)
TO authenticated;


-- =====================================================
-- 4. REMOVE DIRECT WRITE PERMISSIONS
-- =====================================================

REVOKE INSERT, UPDATE, DELETE
ON public.game_rooms
FROM authenticated, anon;

REVOKE INSERT, UPDATE, DELETE
ON public.game_room_players
FROM authenticated, anon;

GRANT SELECT
ON public.game_rooms
TO authenticated;

GRANT SELECT
ON public.game_room_players
TO authenticated;


-- =====================================================
-- 5. RLS POLICIES: GAME ROOMS
-- =====================================================

CREATE POLICY "Room members can view their rooms"
ON public.game_rooms
FOR SELECT
TO authenticated
USING (
  public.is_room_member(id)
);


-- =====================================================
-- 6. RLS POLICIES: GAME ROOM PLAYERS
-- =====================================================

CREATE POLICY "Room members can view participants"
ON public.game_room_players
FOR SELECT
TO authenticated
USING (
  public.is_room_member(room_id)
);


-- =====================================================
-- 7. RLS POLICIES: PROFILES
-- =====================================================

CREATE POLICY "Room members can view each other's profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  public.can_view_room_profile(id)
);
