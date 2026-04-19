-- Hunter QA — Schema inicial
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query

-- ── Runs ──────────────────────────────────────────────────────────────────────
create table if not exists runs (
  id              text        primary key,
  url             text        not null,
  site_name       text        not null,
  status          text        not null default 'pending',
  created_at      timestamptz not null default now(),
  completed_at    timestamptz,
  report          jsonb,
  error           text,
  agent_log       jsonb,
  agent_stats     jsonb,
  analysis_type   text,
  business_context jsonb
);

create index if not exists runs_created_at_idx on runs (created_at desc);

-- ── Domains ───────────────────────────────────────────────────────────────────
create table if not exists domains (
  id        text        primary key,
  url       text        not null,
  site_name text        not null,
  added_at  timestamptz not null default now()
);

-- ── Domain configs (contexto del negocio + automatización) ───────────────────
create table if not exists domain_configs (
  domain_id  text        primary key,
  context    jsonb,
  schedule   jsonb,
  updated_at timestamptz default now()
);

-- ── Settings (fila única por usuario — sin auth por ahora) ───────────────────
create table if not exists settings (
  id   text primary key default 'default',
  plan text not null    default 'starter'
);

insert into settings (id, plan)
values ('default', 'starter')
on conflict (id) do nothing;
