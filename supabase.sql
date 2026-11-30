-- Ejecutar en Supabase → SQL Editor
create table if not exists public.rooms (
  code             text primary key,
  host_id          text not null,
  status           text not null default 'lobby',   -- lobby | playing | won
  monument_choice  int  not null default -1,        -- -1 = casuale
  monument_id      int,                             -- monumento de la partida en curso
  distance         int  not null default 500,       -- metros
  tourist_id       text,
  start_lat        double precision,
  start_lng        double precision,
  tourist_lat      double precision,
  tourist_lng      double precision,
  tourist_heading  double precision default 0,
  round            int  not null default 0,
  started_at       timestamptz,
  won_at           timestamptz,
  created_at       timestamptz not null default now()
);

alter table public.rooms enable row level security;

drop policy if exists "rooms_anon_all" on public.rooms;
create policy "rooms_anon_all" on public.rooms
  for all to anon, authenticated using (true) with check (true);

-- Realtime sobre la tabla
alter publication supabase_realtime add table public.rooms;
