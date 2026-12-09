-- =============================================================================
-- ATELIER NOVA — Studio de création assisté par IA
-- Migration 0001 : schéma, fonctions de contrôle d'accès, RLS, stockage privé.
--
-- Toutes les tables sont préfixées `studio_` : le schéma peut cohabiter sans
-- conflit avec d'autres tables du même projet Supabase (ex. un site catalogue).
-- L'accès au studio est réservé aux personnes présentes dans `studio_members`
-- avec le statut `active`. Un compte Supabase Auth sans adhésion ne voit RIEN.
--
-- Idempotente : peut être rejouée sans erreur.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------
do $$ begin
  create type studio_role as enum ('admin', 'collaborator');
exception when duplicate_object then null; end $$;

do $$ begin
  create type studio_member_status as enum ('active', 'revoked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type studio_project_status as enum ('idea', 'design', 'prototype', 'validation', 'manufacturing_ready');
exception when duplicate_object then null; end $$;

do $$ begin
  create type studio_permission as enum ('view', 'edit');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- Membres du studio
-- -----------------------------------------------------------------------------
create table if not exists studio_members (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text,
  role         studio_role not null default 'collaborator',
  status       studio_member_status not null default 'active',
  -- Un collaborateur peut-il créer ses propres projets ?
  can_create_projects boolean not null default true,
  invited_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Collections (définie avant les projets : un projet peut appartenir à une collection)
-- -----------------------------------------------------------------------------
create table if not exists studio_collections (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  season      text not null default 'permanent',
  description text,
  brief       text,
  -- Identité commune générée par l'IA : palette, matières, langage de design…
  identity    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Projets
-- -----------------------------------------------------------------------------
create table if not exists studio_projects (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users (id) on delete cascade,
  name          text not null,
  description   text,
  category      text not null default 'other',
  season        text not null default 'permanent',
  status        studio_project_status not null default 'idea',
  is_archived   boolean not null default false,
  collection_id uuid references studio_collections (id) on delete set null,
  -- Brief créatif : texte libre, éléments indispensables / à éviter, réponses aux questions de l'IA
  brief         jsonb not null default '{}'::jsonb,
  -- Concept sélectionné et image de couverture
  selected_concept_id uuid,
  cover_path    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists studio_projects_owner_idx on studio_projects (owner_id);
create index if not exists studio_projects_updated_idx on studio_projects (updated_at desc);
create index if not exists studio_projects_collection_idx on studio_projects (collection_id);

-- Accès accordés aux collaborateurs projet par projet
create table if not exists studio_project_access (
  project_id uuid not null references studio_projects (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  permission studio_permission not null default 'view',
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

-- Favoris (par utilisateur)
create table if not exists studio_favorites (
  user_id    uuid not null references auth.users (id) on delete cascade,
  project_id uuid not null references studio_projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);

-- -----------------------------------------------------------------------------
-- Fichiers : inspirations, croquis, photos, rendus IA, exports
-- (le binaire est dans le bucket privé `studio`, chemin `<project_id>/...`)
-- -----------------------------------------------------------------------------
create table if not exists studio_assets (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references studio_projects (id) on delete cascade,
  kind         text not null check (kind in ('inspiration', 'sketch', 'photo', 'logo', 'render', 'export')),
  storage_path text not null,
  mime_type    text,
  caption      text,
  concept_id   uuid,
  version_id   uuid,
  meta         jsonb not null default '{}'::jsonb,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists studio_assets_project_idx on studio_assets (project_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Journal des appels IA (traçabilité, coûts, quotas)
-- -----------------------------------------------------------------------------
create table if not exists studio_generations (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid references studio_projects (id) on delete cascade,
  collection_id uuid references studio_collections (id) on delete cascade,
  kind        text not null,       -- analysis | concepts | variant | stylist | materials | collection | techpack | render
  provider    text not null,       -- anthropic | gemini | openai
  model       text,
  status      text not null default 'succeeded' check (status in ('succeeded', 'failed')),
  input       jsonb not null default '{}'::jsonb,
  output      jsonb,
  usage       jsonb,
  error       text,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists studio_generations_user_day_idx on studio_generations (created_by, created_at desc);
create index if not exists studio_generations_project_idx on studio_generations (project_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Concepts (propositions) et variantes
-- -----------------------------------------------------------------------------
create table if not exists studio_concepts (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references studio_projects (id) on delete cascade,
  generation_id     uuid references studio_generations (id) on delete set null,
  parent_concept_id uuid references studio_concepts (id) on delete set null,
  variant_label     text,
  title             text not null,
  tagline           text,
  description       text,
  rationale         text,
  palette           jsonb not null default '[]'::jsonb,
  construction      jsonb not null default '[]'::jsonb,
  materials         jsonb not null default '[]'::jsonb,
  spec              jsonb not null,           -- DesignSpec (voir src/lib/design/spec.ts)
  is_selected       boolean not null default false,
  created_by        uuid references auth.users (id) on delete set null,
  created_at        timestamptz not null default now()
);
create index if not exists studio_concepts_project_idx on studio_concepts (project_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Versions sauvegardées depuis l'éditeur
-- -----------------------------------------------------------------------------
create table if not exists studio_versions (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references studio_projects (id) on delete cascade,
  concept_id     uuid references studio_concepts (id) on delete set null,
  version_number integer not null,
  label          text,
  spec           jsonb not null,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  unique (project_id, version_number)
);

-- -----------------------------------------------------------------------------
-- Conversation avec le styliste IA
-- -----------------------------------------------------------------------------
create table if not exists studio_messages (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references studio_projects (id) on delete cascade,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null,
  meta        jsonb not null default '{}'::jsonb,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists studio_messages_project_idx on studio_messages (project_id, created_at);

-- -----------------------------------------------------------------------------
-- Dossiers techniques
-- -----------------------------------------------------------------------------
create table if not exists studio_techpacks (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references studio_projects (id) on delete cascade,
  version_id  uuid references studio_versions (id) on delete set null,
  concept_id  uuid references studio_concepts (id) on delete set null,
  content     jsonb not null,
  spec        jsonb not null,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists studio_techpacks_project_idx on studio_techpacks (project_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Bibliothèque de matières
-- -----------------------------------------------------------------------------
create table if not exists studio_materials (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  name           text not null,
  category       text not null,
  composition    text not null,
  weight_min_gsm integer,          -- null = non communiqué
  weight_max_gsm integer,
  weight_note    text,
  texture        text,
  properties     text[] not null default '{}',
  pros           text[] not null default '{}',
  cons           text[] not null default '{}',
  uses           text[] not null default '{}',
  seasons        text[] not null default '{}',
  care           text,
  sustainability text,
  swatch_color   text not null default '#8a8a8a',
  pattern        text not null default 'solid',
  is_builtin     boolean not null default false,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Historique des modifications
-- -----------------------------------------------------------------------------
create table if not exists studio_activity (
  id          bigint generated always as identity primary key,
  project_id  uuid references studio_projects (id) on delete cascade,
  user_id     uuid references auth.users (id) on delete set null,
  action      text not null,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists studio_activity_project_idx on studio_activity (project_id, created_at desc);

-- -----------------------------------------------------------------------------
-- updated_at automatique
-- -----------------------------------------------------------------------------
create or replace function studio_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['studio_members','studio_collections','studio_projects','studio_techpacks','studio_materials'] loop
    execute format('drop trigger if exists %I_touch on %I', t, t);
    execute format('create trigger %I_touch before update on %I for each row execute function studio_touch_updated_at()', t, t);
  end loop;
end $$;

-- Toute écriture sur un élément d'un projet met à jour projects.updated_at
-- (alimente « récemment modifiés » du tableau de bord).
create or replace function studio_bump_project() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update studio_projects set updated_at = now()
   where id = coalesce(new.project_id, old.project_id);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['studio_concepts','studio_versions','studio_assets','studio_techpacks'] loop
    execute format('drop trigger if exists %I_bump on %I', t, t);
    execute format('create trigger %I_bump after insert or update on %I for each row execute function studio_bump_project()', t, t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Fonctions de contrôle d'accès (SECURITY DEFINER : évitent la récursion RLS)
-- -----------------------------------------------------------------------------
create or replace function studio_is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from studio_members
     where user_id = auth.uid() and status = 'active'
  );
$$;

create or replace function studio_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from studio_members
     where user_id = auth.uid() and status = 'active' and role = 'admin'
  );
$$;

create or replace function studio_can_create_projects() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from studio_members
     where user_id = auth.uid() and status = 'active'
       and (role = 'admin' or can_create_projects)
  );
$$;

create or replace function studio_can_view(p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select studio_is_member() and (
    studio_is_admin()
    or exists (select 1 from studio_projects p where p.id = p_project and p.owner_id = auth.uid())
    or exists (select 1 from studio_project_access a where a.project_id = p_project and a.user_id = auth.uid())
  );
$$;

create or replace function studio_can_edit(p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select studio_is_member() and (
    studio_is_admin()
    or exists (select 1 from studio_projects p where p.id = p_project and p.owner_id = auth.uid())
    or exists (select 1 from studio_project_access a
                where a.project_id = p_project and a.user_id = auth.uid() and a.permission = 'edit')
  );
$$;

create or replace function studio_can_view_collection(p_collection uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select studio_is_member() and (
    studio_is_admin()
    or exists (select 1 from studio_collections c where c.id = p_collection and c.owner_id = auth.uid())
    or exists (select 1 from studio_projects p where p.collection_id = p_collection and studio_can_view(p.id))
  );
$$;

-- Ne pas exposer ces fonctions aux visiteurs anonymes
revoke all on function studio_is_member(), studio_is_admin(), studio_can_create_projects(),
  studio_can_view(uuid), studio_can_edit(uuid), studio_can_view_collection(uuid) from public, anon;
grant execute on function studio_is_member(), studio_is_admin(), studio_can_create_projects(),
  studio_can_view(uuid), studio_can_edit(uuid), studio_can_view_collection(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table studio_members        enable row level security;
alter table studio_collections    enable row level security;
alter table studio_projects       enable row level security;
alter table studio_project_access enable row level security;
alter table studio_favorites      enable row level security;
alter table studio_assets         enable row level security;
alter table studio_generations    enable row level security;
alter table studio_concepts       enable row level security;
alter table studio_versions       enable row level security;
alter table studio_messages       enable row level security;
alter table studio_techpacks      enable row level security;
alter table studio_materials      enable row level security;
alter table studio_activity       enable row level security;

-- Aucun accès anonyme
revoke all on studio_members, studio_collections, studio_projects, studio_project_access,
  studio_favorites, studio_assets, studio_generations, studio_concepts, studio_versions,
  studio_messages, studio_techpacks, studio_materials, studio_activity from anon;

-- Suppression des politiques existantes (rejouabilité)
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
            where schemaname = 'public' and tablename like 'studio\_%' loop
    execute format('drop policy if exists %I on %I', r.policyname, r.tablename);
  end loop;
end $$;

-- Membres : chacun voit sa propre fiche ; les membres actifs voient l'équipe ;
-- seuls les admins modifient (les invitations passent par le serveur).
create policy members_select on studio_members for select to authenticated
  using (user_id = auth.uid() or studio_is_member());
create policy members_admin_write on studio_members for all to authenticated
  using (studio_is_admin()) with check (studio_is_admin());

-- Projets
create policy projects_select on studio_projects for select to authenticated
  using (studio_can_view(id));
create policy projects_insert on studio_projects for insert to authenticated
  with check (studio_can_create_projects() and owner_id = auth.uid());
create policy projects_update on studio_projects for update to authenticated
  using (studio_can_edit(id)) with check (studio_can_edit(id));
create policy projects_delete on studio_projects for delete to authenticated
  using (studio_is_admin() or (studio_is_member() and owner_id = auth.uid()));

-- Accès projet : visibles par ceux qui voient le projet, gérés par admin ou propriétaire
create policy access_select on studio_project_access for select to authenticated
  using (studio_can_view(project_id));
create policy access_write on studio_project_access for all to authenticated
  using (studio_is_admin() or exists (select 1 from studio_projects p where p.id = project_id and p.owner_id = auth.uid() and studio_is_member()))
  with check (studio_is_admin() or exists (select 1 from studio_projects p where p.id = project_id and p.owner_id = auth.uid() and studio_is_member()));

-- Favoris : strictement personnels
create policy favorites_own on studio_favorites for all to authenticated
  using (user_id = auth.uid() and studio_can_view(project_id))
  with check (user_id = auth.uid() and studio_can_view(project_id));

-- Collections
create policy collections_select on studio_collections for select to authenticated
  using (studio_can_view_collection(id));
create policy collections_insert on studio_collections for insert to authenticated
  with check (studio_can_create_projects() and owner_id = auth.uid());
create policy collections_update on studio_collections for update to authenticated
  using (studio_is_admin() or (studio_is_member() and owner_id = auth.uid()))
  with check (studio_is_admin() or (studio_is_member() and owner_id = auth.uid()));
create policy collections_delete on studio_collections for delete to authenticated
  using (studio_is_admin() or (studio_is_member() and owner_id = auth.uid()));

-- Tables rattachées à un projet : lecture si visible, écriture si éditable
do $$
declare t text;
begin
  foreach t in array array['studio_assets','studio_concepts','studio_versions','studio_messages','studio_techpacks'] loop
    execute format('create policy %I on %I for select to authenticated using (studio_can_view(project_id))', t || '_select', t);
    execute format('create policy %I on %I for insert to authenticated with check (studio_can_edit(project_id))', t || '_insert', t);
    execute format('create policy %I on %I for update to authenticated using (studio_can_edit(project_id)) with check (studio_can_edit(project_id))', t || '_update', t);
    execute format('create policy %I on %I for delete to authenticated using (studio_can_edit(project_id))', t || '_delete', t);
  end loop;
end $$;

-- Journal IA : lecture si projet visible (ou ses propres appels) ; écriture par le serveur
-- au nom de l'utilisateur (created_by = lui-même).
create policy generations_select on studio_generations for select to authenticated
  using (studio_is_admin() or created_by = auth.uid() or (project_id is not null and studio_can_view(project_id)));
create policy generations_insert on studio_generations for insert to authenticated
  with check (studio_is_member() and created_by = auth.uid()
              and (project_id is null or studio_can_edit(project_id)));

-- Matières : lecture par tous les membres ; ajout par les membres ; modification
-- des matières intégrées réservée aux admins.
create policy materials_select on studio_materials for select to authenticated
  using (studio_is_member());
create policy materials_insert on studio_materials for insert to authenticated
  with check (studio_is_member() and (not is_builtin or studio_is_admin()));
create policy materials_update on studio_materials for update to authenticated
  using (studio_is_admin() or (studio_is_member() and created_by = auth.uid() and not is_builtin))
  with check (studio_is_admin() or (studio_is_member() and created_by = auth.uid() and not is_builtin));
create policy materials_delete on studio_materials for delete to authenticated
  using (studio_is_admin() or (studio_is_member() and created_by = auth.uid() and not is_builtin));

-- Historique : lecture si projet visible ; insertion par soi-même
create policy activity_select on studio_activity for select to authenticated
  using (studio_is_admin() or (project_id is not null and studio_can_view(project_id)));
create policy activity_insert on studio_activity for insert to authenticated
  with check (studio_is_member() and user_id = auth.uid()
              and (project_id is null or studio_can_view(project_id)));

-- -----------------------------------------------------------------------------
-- Stockage : bucket privé `studio`, chemins `<project_id>/<...>`
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studio', 'studio', false, 15728640,
        array['image/png','image/jpeg','image/webp','image/avif','image/svg+xml','application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Extraction sûre de l'UUID projet depuis le chemin
create or replace function studio_path_project(p_name text) returns uuid
language plpgsql immutable as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception when others then
  return null;
end $$;

drop policy if exists studio_storage_select on storage.objects;
drop policy if exists studio_storage_insert on storage.objects;
drop policy if exists studio_storage_update on storage.objects;
drop policy if exists studio_storage_delete on storage.objects;

create policy studio_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'studio' and studio_can_view(studio_path_project(name)));
create policy studio_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'studio' and studio_can_edit(studio_path_project(name)));
create policy studio_storage_update on storage.objects for update to authenticated
  using (bucket_id = 'studio' and studio_can_edit(studio_path_project(name)))
  with check (bucket_id = 'studio' and studio_can_edit(studio_path_project(name)));
create policy studio_storage_delete on storage.objects for delete to authenticated
  using (bucket_id = 'studio' and studio_can_edit(studio_path_project(name)));
