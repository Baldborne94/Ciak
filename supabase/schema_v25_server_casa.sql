-- Ciak — schema v25: il server di casa collegato una volta sola
-- Esegui dopo gli schemi precedenti nel SQL Editor di Supabase (sul NAS: dal
-- pannello, SQL Editor).

-- Il collegamento a Jellyfin (indirizzo e accesso) stava solo nel browser di
-- ogni dispositivo: un PC nuovo, un altro browser o i dati cancellati
-- chiedevano di nuovo utente e password. Qui sta una volta per account, e
-- ogni dispositivo in cui si entra in Ciak lo trova.
--
-- Il token apre la videoteca di Jellyfin: lo legge solo chi lo possiede (la
-- policy sotto), e «Scollega ovunque» lo toglie sia da qui sia da Jellyfin.
-- Resta fuori dal backup scaricabile: è un accesso, non un ricordo di cinema.
create table if not exists public.user_server_casa (
  user_id uuid primary key references auth.users(id) on delete cascade,
  url text not null,
  token text not null,
  jellyfin_user_id text not null,
  utente text not null default '',
  -- L'id di dispositivo con cui Jellyfin conosce Ciak: lo stesso ovunque.
  dispositivo text,
  updated_at timestamptz not null default now()
);

alter table public.user_server_casa enable row level security;

create policy "Ognuno vede e modifica solo il proprio server di casa"
  on public.user_server_casa for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into public.schema_version (version) values (25)
on conflict (version) do nothing;
