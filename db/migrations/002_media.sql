-- Images des cartes (logo, bannière) : converties en PNG côté serveur.
create table media (
  id                uuid primary key default gen_random_uuid(),
  establishment_id  uuid not null references establishments(id) on delete cascade,
  kind              text not null check (kind in ('logo', 'strip')),
  png               bytea not null,
  png_2x            bytea not null,
  width             int not null,
  height            int not null,
  created_at        timestamptz not null default now()
);
create index media_establishment_idx on media (establishment_id);
