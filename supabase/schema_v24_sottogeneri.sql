-- Ciak — schema v24: il sottogenere scelto a mano
-- Esegui dopo gli schemi precedenti nel SQL Editor di Supabase (sul NAS: dal
-- pannello, SQL Editor).

-- I sottogeneri (Slasher, Zombie, Spaghetti western…) non esistono su TMDB:
-- Ciak li ricava dalle sue parole chiave, e dove sbaglia o non trova niente
-- l'utente sceglie il suo. Uno per titolo: è lo scaffale del negozio in cui
-- il titolo sta, e in un negozio un film sta in un posto solo.
--
-- Tabella a sé e non una colonna di user_titles: i titoli della videoteca non
-- sono per forza nell'archivio.
create table if not exists public.user_sottogeneri (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tmdb_id integer not null,
  -- 'movie' | 'tv': gli id TMDB sono unici solo dentro un tipo.
  media_type text not null check (media_type in ('movie', 'tv')),
  sottogenere text not null check (length(trim(sottogenere)) between 1 and 60),
  updated_at timestamptz not null default now(),
  unique (user_id, tmdb_id, media_type)
);

alter table public.user_sottogeneri enable row level security;

create policy "Ognuno vede e modifica solo i propri sottogeneri"
  on public.user_sottogeneri for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into public.schema_version (version) values (24)
on conflict (version) do nothing;
