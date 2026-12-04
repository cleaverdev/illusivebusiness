-- Illusive : schéma complet (comptes, abonnements, établissements, cartes versionnées,
-- portefeuille client, Scan Express, Apple Wallet, journal d'audit).

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ——— Plateforme ———
create table plans (
  code                 text primary key,
  name                 text not null,
  description          text not null default '',
  monthly_price_cents  int  not null default 0 check (monthly_price_cents >= 0),
  currency             text not null default 'eur',
  stripe_price_id      text,
  max_establishments   int,          -- null = illimité
  max_programs         int,
  max_staff            int,
  max_customers        int,
  apple_wallet         boolean not null default true,
  is_public            boolean not null default true,
  sort_order           int  not null default 0,
  updated_at           timestamptz not null default now()
);

create table platform_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- ——— Comptes ———
create table users (
  id             uuid primary key default gen_random_uuid(),
  email          citext not null unique,
  password_hash  text not null,
  first_name     text not null,
  last_name      text not null,
  is_admin       boolean not null default false,
  created_at     timestamptz not null default now()
);

create table sessions (
  id            text primary key,           -- empreinte SHA-256 du jeton du cookie
  user_id       uuid not null references users(id) on delete cascade,
  expires_at    timestamptz not null,
  created_at    timestamptz not null default now(),
  user_agent    text,
  ip            text
);
create index sessions_user_idx on sessions (user_id);

create table login_attempts (
  id          bigserial primary key,
  email       citext not null,
  ip          text,
  success     boolean not null,
  created_at  timestamptz not null default now()
);
create index login_attempts_email_idx on login_attempts (email, created_at desc);

-- ——— Commerçants ———
create table merchants (
  id                      uuid primary key default gen_random_uuid(),
  name                    text not null,
  plan_code               text not null references plans(code),
  subscription_status     text not null default 'trialing'
                            check (subscription_status in ('trialing', 'active', 'past_due', 'canceled', 'incomplete', 'unpaid')),
  trial_ends_at           timestamptz,
  current_period_end      timestamptz,
  stripe_customer_id      text unique,
  stripe_subscription_id  text unique,
  created_at              timestamptz not null default now()
);

create table establishments (
  id           uuid primary key default gen_random_uuid(),
  merchant_id  uuid not null references merchants(id) on delete cascade,
  name         text not null,
  address      text,
  city         text,
  phone        text,
  join_code    text not null unique,         -- lien public d'inscription des clients
  created_at   timestamptz not null default now()
);

create table staff_members (
  id                uuid primary key default gen_random_uuid(),
  establishment_id  uuid not null references establishments(id) on delete cascade,
  user_id           uuid not null references users(id) on delete cascade,
  role              text not null check (role in ('owner', 'manager', 'employee')),
  permissions       text[] not null default '{}',
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  unique (establishment_id, user_id)
);

create table staff_invitations (
  id                uuid primary key default gen_random_uuid(),
  establishment_id  uuid not null references establishments(id) on delete cascade,
  email             citext not null,
  role              text not null check (role in ('manager', 'employee')),
  permissions       text[] not null default '{}',
  token_hash        text not null unique,
  invited_by        uuid references staff_members(id) on delete set null,
  expires_at        timestamptz not null,
  accepted_at       timestamptz,
  revoked_at        timestamptz,
  created_at        timestamptz not null default now()
);

-- ——— Cartes (programmes) et leurs versions ———
create table programs (
  id                  uuid primary key default gen_random_uuid(),
  establishment_id    uuid not null references establishments(id) on delete cascade,
  kind                text not null check (kind in ('stamps', 'points')),
  status              text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_version   uuid,               -- version visible des clients
  duplicated_from     uuid references programs(id) on delete set null,
  created_at          timestamptz not null default now(),
  archived_at         timestamptz
);
create index programs_establishment_idx on programs (establishment_id);

-- Une version ne change plus une fois publiée : modifier une carte publiée crée un brouillon.
create table program_versions (
  id               uuid primary key default gen_random_uuid(),
  program_id       uuid not null references programs(id) on delete cascade,
  version          int  not null,
  name             text not null,
  description      text not null default '',
  reward_label     text not null,
  stamps_required  int check (stamps_required between 1 and 50),
  points_required  int check (points_required > 0),
  points_per_euro  numeric(8,2) check (points_per_euro > 0),
  terms            text not null default '',
  design           jsonb not null default '{}',
  published_at     timestamptz,
  created_by       uuid references staff_members(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (program_id, version)
);
alter table programs add foreign key (published_version) references program_versions(id) on delete set null;

-- ——— Clients ———
create table customers (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references users(id) on delete cascade,
  phone       text,
  created_at  timestamptz not null default now()
);

create table memberships (
  id                uuid primary key default gen_random_uuid(),
  program_id        uuid not null references programs(id) on delete cascade,
  customer_id       uuid not null references customers(id) on delete cascade,
  stamps            int  not null default 0 check (stamps >= 0),
  points            int  not null default 0 check (points >= 0),
  joined_at         timestamptz not null default now(),
  last_visit_at     timestamptz,
  -- Apple Wallet
  pass_serial       text not null unique default encode(gen_random_bytes(16), 'hex'),
  pass_auth_token   text not null default encode(gen_random_bytes(24), 'hex'),
  updated_at        timestamptz not null default now(),
  unique (program_id, customer_id)
);
create index memberships_program_idx on memberships (program_id);
create index memberships_customer_idx on memberships (customer_id);

-- Jetons des QR codes : à usage unique. « live » = affiché dans l'app (expire vite),
-- « pass » = imprimé dans le pass Apple Wallet (remplacé après chaque utilisation).
create table scan_tokens (
  id             uuid primary key default gen_random_uuid(),
  membership_id  uuid not null references memberships(id) on delete cascade,
  kind           text not null check (kind in ('live', 'pass')),
  token_hash     text not null unique,
  expires_at     timestamptz,
  consumed_at    timestamptz,
  created_at     timestamptz not null default now()
);
create index scan_tokens_membership_idx on scan_tokens (membership_id, kind);

-- Lecture d'un QR par un employé : la carte est identifiée, rien n'est encore modifié.
create table scan_intents (
  id               uuid primary key default gen_random_uuid(),
  scan_token_id    uuid not null references scan_tokens(id) on delete cascade,
  membership_id    uuid not null references memberships(id) on delete cascade,
  staff_member_id  uuid not null references staff_members(id) on delete cascade,
  expires_at       timestamptz not null,
  completed_at     timestamptz,
  created_at       timestamptz not null default now()
);

create table transactions (
  id                  uuid primary key default gen_random_uuid(),
  membership_id       uuid not null references memberships(id) on delete cascade,
  program_version_id  uuid references program_versions(id) on delete set null,
  staff_member_id     uuid references staff_members(id) on delete set null,
  scan_intent_id      uuid references scan_intents(id) on delete set null,
  kind                text not null check (kind in ('stamp_add', 'points_credit', 'points_debit', 'reward_redeem')),
  amount              int  not null default 1 check (amount > 0),
  balance_after       int  not null,
  idempotency_key     text not null unique,
  created_at          timestamptz not null default now()
);
create index transactions_membership_created_idx on transactions (membership_id, created_at desc);
create index transactions_created_idx on transactions (created_at desc);

-- ——— Apple Wallet : appareils enregistrés ———
create table wallet_devices (
  device_library_id  text primary key,
  push_token         text not null,
  updated_at         timestamptz not null default now()
);

create table wallet_registrations (
  device_library_id  text not null references wallet_devices(device_library_id) on delete cascade,
  membership_id      uuid not null references memberships(id) on delete cascade,
  created_at         timestamptz not null default now(),
  primary key (device_library_id, membership_id)
);

create table wallet_logs (
  id          bigserial primary key,
  message     text not null,
  created_at  timestamptz not null default now()
);

-- ——— Journal ———
create table audit_log (
  id                bigserial primary key,
  user_id           uuid references users(id) on delete set null,
  establishment_id  uuid references establishments(id) on delete cascade,
  action            text not null,
  details           jsonb not null default '{}',
  ip                text,
  created_at        timestamptz not null default now()
);
create index audit_log_establishment_idx on audit_log (establishment_id, created_at desc);
create index audit_log_action_idx on audit_log (action, created_at desc);

create table stripe_events (
  id           text primary key,
  type         text not null,
  received_at  timestamptz not null default now()
);

create table schema_migrations (
  version     text primary key,
  applied_at  timestamptz not null default now()
);

-- Formules initiales : prix et limites se modifient depuis l'administration Illusive.
insert into plans (code, name, description, monthly_price_cents, max_establishments, max_programs, max_staff, max_customers, sort_order) values
  ('starter',    'Starter',    'Un établissement, une carte.',                 0, 1,    1,    2,    500,  1),
  ('pro',        'Pro',        'Plusieurs cartes et une équipe.',              0, 1,    5,    10,   5000, 2),
  ('business',   'Business',   'Plusieurs établissements.',                    0, 5,    20,   50,   null, 3),
  ('enterprise', 'Enterprise', 'Sur mesure.',                                  0, null, null, null, null, 4);

insert into platform_settings (key, value) values
  ('trial_days', '14'::jsonb),
  ('trial_plan', '"pro"'::jsonb);
