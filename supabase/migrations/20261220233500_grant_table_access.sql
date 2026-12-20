-- Give signed-in users (including silent anonymous sign-ins) access to the
-- tables. Newer Supabase projects no longer grant this automatically, which
-- caused "permission denied for table games". Row level security policies
-- (in the initial schema) still decide which rows each user can see/change.

grant usage on schema public to authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.games to authenticated;
grant select, insert, delete on public.players to authenticated;
grant select, insert, update on public.cards to authenticated;

grant execute on function public.is_game_member(uuid) to authenticated;
