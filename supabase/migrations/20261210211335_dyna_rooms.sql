
-- =====================================================
-- PRIVATE REALTIME CHANNELS
-- =====================================================

CREATE POLICY "Room members can subscribe to their channel"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  (SELECT realtime.topic()) ~
    '^room:[0-9a-fA-F-]{36}$'
  AND public.is_room_member(
    substring(
      (SELECT realtime.topic())
      FROM 6
    )::UUID
  )
);

CREATE POLICY "Room members can publish presence"
ON realtime.messages
FOR INSERT
TO authenticated
WITH CHECK (
  realtime.messages.extension = 'presence'
  AND (SELECT realtime.topic()) ~
    '^room:[0-9a-fA-F-]{36}$'
  AND public.is_room_member(
    substring(
      (SELECT realtime.topic())
      FROM 6
    )::UUID
  )
);

-- =====================================================
-- 1. BROADCAST TRIGGER FUNCTION
-- =====================================================



CREATE OR REPLACE FUNCTION public.broadcast_room_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_room_id UUID;
BEGIN

  IF TG_TABLE_NAME = 'game_rooms' THEN
    IF TG_OP = 'DELETE' THEN
      v_room_id := OLD.id;
    ELSE
      v_room_id := NEW.id;
    END IF;
  ELSE
    IF TG_OP = 'DELETE' THEN
      v_room_id := OLD.room_id;
    ELSE
      v_room_id := NEW.room_id;
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN

    PERFORM realtime.broadcast_changes(
      'room:' || v_room_id::TEXT,
      TG_OP,
      TG_OP,
      TG_TABLE_NAME,
      TG_TABLE_SCHEMA,
      NEW,
      NULL
    );

  ELSIF TG_OP = 'UPDATE' THEN

    PERFORM realtime.broadcast_changes(
      'room:' || v_room_id::TEXT,
      TG_OP,
      TG_OP,
      TG_TABLE_NAME,
      TG_TABLE_SCHEMA,
      NEW,
      OLD
    );

  ELSIF TG_OP = 'DELETE' THEN

    PERFORM realtime.broadcast_changes(
      'room:' || v_room_id::TEXT,
      TG_OP,
      TG_OP,
      TG_TABLE_NAME,
      TG_TABLE_SCHEMA,
      NULL,
      OLD
    );

  END IF;

  RETURN NULL;
END;
$$;




-- =====================================================
-- 2. GAME ROOMS TRIGGER
-- =====================================================

CREATE TRIGGER game_rooms_broadcast_trigger
AFTER UPDATE OR DELETE
ON public.game_rooms
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_room_changes();


-- =====================================================
-- 3. GAME ROOM PLAYERS TRIGGER
-- =====================================================

CREATE TRIGGER game_room_players_broadcast_trigger
AFTER INSERT OR UPDATE OR DELETE
ON public.game_room_players
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_room_changes();
