
-- =====================================================
-- 1. TABLE: game_rooms
-- =====================================================

CREATE TABLE public.game_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  code TEXT NOT NULL,

  host_id UUID NOT NULL
    REFERENCES public.profiles(id)
    ON DELETE CASCADE,

  status TEXT NOT NULL DEFAULT 'WAITING',

  is_locked BOOLEAN NOT NULL DEFAULT FALSE,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT game_rooms_code_format
    CHECK (code ~ '^[A-HJ-NP-Z2-9]{6}$'),

  CONSTRAINT game_rooms_code_unique UNIQUE (code),

  CONSTRAINT game_rooms_status_check
    CHECK (status IN (
      'WAITING',
      'CONFIGURING',
      'IN_GAME',
      'CLOSED'
    ))
);


-- =====================================================
-- 2. TABLE: game_room_players
-- =====================================================

CREATE TABLE public.game_room_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  room_id UUID NOT NULL
    REFERENCES public.game_rooms(id)
    ON DELETE CASCADE,

  profile_id UUID NOT NULL
    REFERENCES public.profiles(id)
    ON DELETE CASCADE,

  role TEXT NOT NULL DEFAULT 'PLAYER',

  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT game_room_players_role_check
    CHECK (role IN ('HOST', 'PLAYER')),

  CONSTRAINT game_room_players_room_profile_unique
    UNIQUE (room_id, profile_id),

  CONSTRAINT game_room_players_profile_unique
    UNIQUE (profile_id)
);


-- =====================================================
-- 3. INDEXES
-- =====================================================

-- Unique code for each room
CREATE UNIQUE INDEX game_rooms_code_unique
ON public.game_rooms (code);

-- Quick lookup of rooms by host
CREATE INDEX game_rooms_host_id_idx
ON public.game_rooms (host_id);

-- Quick lookup of participants by room
CREATE INDEX game_room_players_room_id_idx
ON public.game_room_players (room_id);


-- =====================================================
-- 4. ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.game_rooms
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.game_room_players
ENABLE ROW LEVEL SECURITY;


-- =====================================================
-- 5. GRANTS
-- Policies will be configured separately.
-- =====================================================

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.game_rooms
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.game_room_players
TO authenticated;
