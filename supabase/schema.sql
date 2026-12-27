-- ============================================================
-- AJEDREZ EN FAMILIA — Esquema de Supabase (Postgres + Realtime)
-- Copiá y pegá todo este archivo en Supabase -> SQL Editor -> Run
-- ============================================================

-- 1. Tabla de perfiles familiares
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_emoji text not null default '♟️',
  xp integer not null default 0,
  streak integer not null default 1,
  games_played integer not null default 0,
  games_won integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles visibles para usuarios autenticados"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Cada usuario puede insertar su propio perfil"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Cada usuario puede actualizar su propio perfil"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id);

-- Trigger para crear perfil automáticamente al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_emoji)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar_emoji', '♟️')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Tabla de partidas online (Tiempo Real + Por Turnos)
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  white_id uuid not null references public.profiles(id) on delete cascade,
  black_id uuid not null references public.profiles(id) on delete cascade,
  fen text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  pgn text not null default '',
  last_move_from text,
  last_move_to text,
  mode text not null default 'turnos' check (mode in ('tiempo_real', 'turnos')),
  time_control_minutes integer not null default 0,
  white_time_ms integer not null default 0,
  black_time_ms integer not null default 0,
  coach_enabled boolean not null default true,
  status text not null default 'active' check (status in ('active', 'finished')),
  winner_id uuid references public.profiles(id),
  result_reason text,
  turn text not null default 'w' check (turn in ('w', 'b')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.games enable row level security;

create policy "Los jugadores pueden ver sus partidas"
  on public.games for select
  to authenticated
  using (auth.uid() = white_id or auth.uid() = black_id);

create policy "Usuarios autenticados pueden crear partidas"
  on public.games for insert
  to authenticated
  with check (auth.uid() = white_id or auth.uid() = black_id);

create policy "Los jugadores pueden actualizar sus partidas"
  on public.games for update
  to authenticated
  using (auth.uid() = white_id or auth.uid() = black_id);

-- 3. Activar Realtime para que las jugadas lleguen al instante al otro celular
alter publication supabase_realtime add table public.games;
