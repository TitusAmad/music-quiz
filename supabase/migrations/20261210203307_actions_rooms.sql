
-- =====================================================
-- 1. CREATE GAME ROOM
-- =====================================================

CREATE OR REPLACE FUNCTION public.create_game_room()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_room_id UUID;
  v_code TEXT;
BEGIN
  -- Authentication
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Check existing participation
  IF EXISTS (
    SELECT 1
    FROM public.game_room_players
    WHERE profile_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'You already belong to a room';
  END IF;

  -- Generate a unique 6-character code
  LOOP
    v_code := '';

    FOR i IN 1..6 LOOP
      v_code := v_code ||
        pg_catalog.substr(
          'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
          (pg_catalog.floor(pg_catalog.random() * 32)::INTEGER) + 1,
          1
        );
    END LOOP;

    BEGIN
      INSERT INTO public.game_rooms (
        code,
        host_id
      )
      VALUES (
        v_code,
        v_user_id
      )
      RETURNING id INTO v_room_id;

      EXIT;

    EXCEPTION
      WHEN unique_violation THEN
        -- Generate another code if already used
        CONTINUE;
    END;
  END LOOP;

  -- Register creator as HOST
  INSERT INTO public.game_room_players (
    room_id,
    profile_id,
    role
  )
  VALUES (
    v_room_id,
    v_user_id,
    'HOST'
  );

  RETURN v_room_id;
END;
$$;


-- =====================================================
-- 2. JOIN GAME ROOM
-- =====================================================

CREATE OR REPLACE FUNCTION public.join_game_room(
  p_code TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_room_id UUID;
  v_status TEXT;
  v_is_locked BOOLEAN;
  v_player_count INTEGER;
  v_existing_room UUID;
BEGIN
  -- Authentication
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Check existing participation
  SELECT room_id
  INTO v_existing_room
  FROM public.game_room_players
  WHERE profile_id = v_user_id;

  IF FOUND THEN
    IF EXISTS (
      SELECT 1
      FROM public.game_rooms
      WHERE id = v_existing_room
        AND code = pg_catalog.upper(
          pg_catalog.btrim(p_code)
        )
        AND status IN ('WAITING', 'CONFIGURING')
    ) THEN
      -- Idempotent join
      RETURN v_existing_room;
    END IF;

    RAISE EXCEPTION 'You already belong to another room';
  END IF;

  -- Find and lock room
  SELECT id, status, is_locked
  INTO v_room_id, v_status, v_is_locked
  FROM public.game_rooms
  WHERE code = pg_catalog.upper(
    pg_catalog.btrim(p_code)
  )
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  -- Check room status
  IF v_status NOT IN ('WAITING', 'CONFIGURING') THEN
    RAISE EXCEPTION 'Room is not accepting players';
  END IF;

  -- Check lock
  IF v_is_locked THEN
    RAISE EXCEPTION 'Room is locked';
  END IF;

  -- Check capacity
  SELECT COUNT(*)
  INTO v_player_count
  FROM public.game_room_players
  WHERE room_id = v_room_id;

  IF v_player_count >= 8 THEN
    RAISE EXCEPTION 'Room is full';
  END IF;

  -- Register participant
  BEGIN
    INSERT INTO public.game_room_players (
      room_id,
      profile_id,
      role
    )
    VALUES (
      v_room_id,
      v_user_id,
      'PLAYER'
    );

  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'You already belong to another room';
  END;

  -- Update activity
  UPDATE public.game_rooms
  SET last_activity_at = pg_catalog.now()
  WHERE id = v_room_id;

  RETURN v_room_id;
END;
$$;


-- =====================================================
-- 3. LEAVE GAME ROOM
-- =====================================================

CREATE OR REPLACE FUNCTION public.leave_game_room(
  p_room_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_host_id UUID;
  v_next_host_id UUID;
BEGIN
  -- Authentication
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Lock room
  SELECT host_id
  INTO v_host_id
  FROM public.game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  -- Check membership
  IF NOT EXISTS (
    SELECT 1
    FROM public.game_room_players
    WHERE room_id = p_room_id
      AND profile_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'You are not a member of this room';
  END IF;

  -- Remove participant
  DELETE FROM public.game_room_players
  WHERE room_id = p_room_id
    AND profile_id = v_user_id;

  -- If host leaves, transfer ownership
  IF v_host_id = v_user_id THEN

    -- Select oldest remaining participant
    SELECT profile_id
    INTO v_next_host_id
    FROM public.game_room_players
    WHERE room_id = p_room_id
    ORDER BY joined_at ASC, id ASC
    LIMIT 1;

    IF v_next_host_id IS NULL THEN

      -- No participant remains: delete room
      DELETE FROM public.game_rooms
      WHERE id = p_room_id;

    ELSE

      -- Update room host
      UPDATE public.game_rooms
      SET
        host_id = v_next_host_id,
        last_activity_at = pg_catalog.now()
      WHERE id = p_room_id;

      -- Update participant roles
      UPDATE public.game_room_players
      SET role = CASE
        WHEN profile_id = v_next_host_id
          THEN 'HOST'
        ELSE 'PLAYER'
      END
      WHERE room_id = p_room_id;

    END IF;

  ELSE

    -- Regular participant leaves
    UPDATE public.game_rooms
    SET last_activity_at = pg_catalog.now()
    WHERE id = p_room_id;

  END IF;
END;
$$;

-- =====================================================
-- 4. START GAME ROOM CONFIGURATION
-- =====================================================

CREATE OR REPLACE FUNCTION public.start_game_room_configuration(
  p_room_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_host_id UUID;
  v_status TEXT;
BEGIN
  -- Authentication
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Lock room
  SELECT host_id, status
  INTO v_host_id, v_status
  FROM public.game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  -- Check host permissions
  IF v_host_id <> v_user_id THEN
    RAISE EXCEPTION 'Only the host can configure the game';
  END IF;

  -- Check current status
  IF v_status <> 'WAITING' THEN
    RAISE EXCEPTION 'Room is not waiting for configuration';
  END IF;

  -- Update room status
  UPDATE public.game_rooms
  SET
    status = 'CONFIGURING',
    last_activity_at = pg_catalog.now()
  WHERE id = p_room_id;

END;
$$;

-- =====================================================
-- 5. VALIDATE GAME ROOM CONFIGURATION
-- =====================================================


CREATE OR REPLACE FUNCTION public.save_game_room_config(
  p_room_id UUID,
  p_config JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_host_id UUID;
  v_status TEXT;
BEGIN

  -- Authentication
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Validate configuration
  IF p_config IS NULL
    OR pg_catalog.jsonb_typeof(p_config) <> 'object'
    OR p_config->>'mode' IS DISTINCT FROM 'multiplayer'
  THEN
    RAISE EXCEPTION 'Invalid game configuration';
  END IF;

  -- Lock room
  SELECT host_id, status
  INTO v_host_id, v_status
  FROM public.game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  -- Check host
  IF v_host_id <> v_user_id THEN
    RAISE EXCEPTION 'Only the host can configure the game';
  END IF;

  -- Check room status
  IF v_status <> 'CONFIGURING' THEN
    RAISE EXCEPTION 'Room is not being configured';
  END IF;

  -- Save configuration
  UPDATE public.game_rooms
  SET
    game_config = p_config,
    last_activity_at = pg_catalog.now()
  WHERE id = p_room_id;

END;
$$;

-- =====================================================
-- 6. START GAME ROOM
-- =====================================================

CREATE OR REPLACE FUNCTION public.start_game_room(
  p_room_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_host_id UUID;
  v_status TEXT;
  v_game_config JSONB;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Lock room
  SELECT host_id, status, game_config
  INTO v_host_id, v_status, v_game_config
  FROM public.game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  -- Check host
  IF v_host_id <> v_user_id THEN
    RAISE EXCEPTION 'Only the host can start the game';
  END IF;

  -- Check room status
  IF v_status <> 'CONFIGURING' THEN
    RAISE EXCEPTION 'Room is not ready to start';
  END IF;

  -- Check configuration
  IF v_game_config IS NULL THEN
    RAISE EXCEPTION 'Game configuration is missing';
  END IF;

  -- Start game
  UPDATE public.game_rooms
  SET
    status = 'IN_GAME',
    last_activity_at = pg_catalog.now()
  WHERE id = p_room_id;

END;
$$;

-- =====================================================
-- 4. FUNCTION PERMISSIONS
-- =====================================================

REVOKE ALL ON FUNCTION public.create_game_room()
FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.join_game_room(TEXT)
FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.leave_game_room(UUID)
FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION
  public.start_game_room_configuration(UUID)
FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.save_game_room_config(UUID, JSONB)
FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.start_game_room(UUID)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_game_room()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.join_game_room(TEXT)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.leave_game_room(UUID)
TO authenticated;

GRANT EXECUTE ON FUNCTION
  public.start_game_room_configuration(UUID)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.save_game_room_config(UUID, JSONB)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.start_game_room(UUID)
TO authenticated;