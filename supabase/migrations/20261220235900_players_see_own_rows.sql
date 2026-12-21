-- Fix "new row violates row-level security policy for table players"
-- when hosting or joining a game.
--
-- Joining inserts your own players row and reads it back in the same step.
-- The only read policy was "you're a member of this game", and that check
-- can't see the row being inserted yet, so the read-back was refused.
-- Letting everyone always see their own players rows fixes it.
create policy "Users can see their own player rows"
  on public.players for select to authenticated
  using ((select auth.uid()) = user_id);
