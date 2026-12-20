-- Volley Bingo: initial schema.
-- Run this in the Supabase dashboard (SQL Editor) or with `supabase db push`.
--
-- Design notes
-- * Each card stores its own 25 squares and its own 25 marks.
--   Marks live on the card, not on the game, so a later "caller mode"
--   is just a host screen that writes marks onto every card in a game.
-- * Index 12 (the middle of the 5x5 grid) is the free space and starts marked.
-- * A card's squares can never change after it is created (see trigger below).

-- ---------------------------------------------------------------------------
-- profiles: one row per signed-in user, holds the display name.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Player'
    check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);

-- Create a profile automatically when someone signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(left(new.raw_user_meta_data ->> 'display_name', 40), ''),
      nullif(left(split_part(new.email, '@', 1), 40), ''),
      'Player'
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- games: a bingo game, joined with a short code.
-- ---------------------------------------------------------------------------
create table public.games (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id) on delete cascade,
  name text not null default 'Volleyball Bingo'
    check (char_length(name) between 1 and 80),
  join_code text not null unique
    check (join_code ~ '^[A-Z0-9]{4,8}$'),
  status text not null default 'lobby'
    check (status in ('lobby', 'active', 'finished')),
  -- The squares cards are drawn from. A 5x5 card needs at least 24.
  square_pool text[] not null
    check (cardinality(square_pool) >= 24),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- players: who has joined which game.
-- ---------------------------------------------------------------------------
create table public.players (
  game_id uuid not null references public.games (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (game_id, user_id)
);

create index players_user_id_idx on public.players (user_id);

-- ---------------------------------------------------------------------------
-- cards: one saved card per player per game.
-- ---------------------------------------------------------------------------
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null,
  user_id uuid not null,
  -- 25 squares in row order (index = row * 5 + col). Index 12 is 'FREE'.
  squares text[] not null check (cardinality(squares) = 25),
  -- 25 marks, same order as squares. The free space starts marked.
  marks boolean[] not null default array[
    false, false, false, false, false,
    false, false, false, false, false,
    false, false, true,  false, false,
    false, false, false, false, false,
    false, false, false, false, false
  ]::boolean[] check (cardinality(marks) = 25),
  -- Set when the card first gets a bingo, so everyone can be told.
  bingo_at timestamptz,
  created_at timestamptz not null default now(),
  unique (game_id, user_id),
  foreign key (game_id, user_id)
    references public.players (game_id, user_id) on delete cascade
);

-- A card's squares, owner and game can never change once saved.
create function public.prevent_card_square_changes()
returns trigger
language plpgsql
as $$
begin
  if new.squares is distinct from old.squares
     or new.game_id is distinct from old.game_id
     or new.user_id is distinct from old.user_id then
    raise exception 'A card''s squares cannot be changed once it is created';
  end if;
  return new;
end;
$$;

create trigger cards_lock_squares
  before update on public.cards
  for each row execute function public.prevent_card_square_changes();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.players enable row level security;
alter table public.cards enable row level security;

-- True when the current user has joined the given game.
-- security definer avoids a policy on players querying players again.
create function public.is_game_member(target_game_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.players
    where game_id = target_game_id and user_id = (select auth.uid())
  );
$$;

-- profiles: any signed-in user can read names; you can only edit your own.
create policy "Profiles are readable by signed-in users"
  on public.profiles for select to authenticated using (true);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- games: signed-in users can read games (needed to look one up by join code).
create policy "Games are readable by signed-in users"
  on public.games for select to authenticated using (true);
create policy "Users can create games they host"
  on public.games for insert to authenticated
  with check ((select auth.uid()) = host_id);
create policy "Hosts can update their games"
  on public.games for update to authenticated
  using ((select auth.uid()) = host_id) with check ((select auth.uid()) = host_id);
create policy "Hosts can delete their games"
  on public.games for delete to authenticated
  using ((select auth.uid()) = host_id);

-- players: members of a game can see each other; you can only join as yourself.
create policy "Game members can see players"
  on public.players for select to authenticated
  using (public.is_game_member(game_id));
create policy "Users can join games as themselves"
  on public.players for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can leave games"
  on public.players for delete to authenticated
  using ((select auth.uid()) = user_id);

-- cards: members of a game can see every card in it (to show bingos);
-- you can create and mark only your own card.
create policy "Game members can see cards"
  on public.cards for select to authenticated
  using (public.is_game_member(game_id));
create policy "Players can create their own card"
  on public.cards for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Players can mark their own card"
  on public.cards for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Realtime: broadcast changes to games and cards so everyone sees
-- marks, game status and "Bingo!" live.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.games, public.cards;
