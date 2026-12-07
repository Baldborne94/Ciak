-- Ciak — schema v26: «Continua a guardare» sfoltito, uguale su ogni dispositivo
-- Esegui dopo gli schemi precedenti nel SQL Editor (sul NAS: dal pannello,
-- SQL Editor).

-- Un titolo tolto col ✕ da «Continua a guardare» (la Sala, la videoteca, la
-- Cineteca) era una scelta del dispositivo: tolto dal PC, sul telefono restava.
-- Ora sta nell'account. `chiave` è ciò che la fila conosce: l'id del file per
-- un film o un video, la chiave della serie o della saga; `quando` è l'ultima
-- volta che lo si guardava quando è stato tolto (riprenderlo dopo lo rimette
-- in fila da solo; vuoto se non si sapeva).
create table if not exists public.user_continua_tolti (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chiave text not null check (length(chiave) between 1 and 300),
  quando text not null default '',
  updated_at timestamptz not null default now(),
  unique (user_id, chiave)
);

alter table public.user_continua_tolti enable row level security;

create policy "Ognuno vede e modifica solo i propri tolti"
  on public.user_continua_tolti for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into public.schema_version (version) values (26)
on conflict (version) do nothing;
