BEGIN;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'c8413b2a-93df-4fb3-8922-c92959510a8d';

SELECT public.join_game_room('ABC123');

ROLLBACK;