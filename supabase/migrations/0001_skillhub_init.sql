-- Avenlyra WorkBridge — consolidated PostgreSQL schema (Supabase)
-- Converted from the legacy MySQL schema (drizzle/0000-0003). Idempotent-friendly for a fresh database.

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('admin', 'employee');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE user_status AS ENUM ('active', 'inactive', 'invited');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE video_status AS ENUM ('pending', 'approved', 'rejected', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE project_status AS ENUM ('draft', 'pending', 'approved', 'rejected', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE project_media_type AS ENUM ('image', 'video');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE request_status AS ENUM ('pending', 'accepted', 'declined', 'scheduled', 'in_progress', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS organizations (
  id serial PRIMARY KEY,
  name varchar(180) NOT NULL,
  slug varchar(120) NOT NULL UNIQUE,
  logo_url text,
  auto_approve_videos boolean NOT NULL DEFAULT false,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_users (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id),
  open_id varchar(128) UNIQUE,
  username varchar(80),
  email varchar(320) NOT NULL,
  password_hash text,
  name varchar(180) NOT NULL,
  employee_id varchar(80),
  department varchar(140),
  job_title varchar(180),
  location varchar(140),
  avatar_url text,
  bio text,
  role user_role NOT NULL DEFAULT 'employee',
  status user_status NOT NULL DEFAULT 'active',
  points integer NOT NULL DEFAULT 0,
  last_signed_in timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS skillhub_users_org_email_idx ON skillhub_users (organization_id, email);
CREATE UNIQUE INDEX IF NOT EXISTS skillhub_users_org_username_idx ON skillhub_users (organization_id, username);

CREATE TABLE IF NOT EXISTS skillhub_employee_profiles (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  headline varchar(220),
  professional_summary text,
  cv_url text,
  cv_file_name varchar(220),
  cv_updated_at timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS skillhub_employee_profiles_org_user_idx ON skillhub_employee_profiles (organization_id, user_id);

CREATE TABLE IF NOT EXISTS skillhub_auth_sessions (
  id varchar(96) PRIMARY KEY,
  user_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  expires_at timestamp NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_video_categories (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name varchar(140) NOT NULL,
  description text,
  icon varchar(64) NOT NULL DEFAULT 'sparkles',
  accent_color varchar(32) NOT NULL DEFAULT '#20c7b5',
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS skillhub_categories_org_name_idx ON skillhub_video_categories (organization_id, name);

CREATE TABLE IF NOT EXISTS skillhub_skill_videos (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  owner_id integer NOT NULL REFERENCES skillhub_users(id),
  category_id integer REFERENCES skillhub_video_categories(id),
  title varchar(220) NOT NULL,
  description text NOT NULL,
  hashtags text,
  storage_key text,
  video_url text,
  thumbnail_key text,
  status video_status NOT NULL DEFAULT 'pending',
  is_featured boolean NOT NULL DEFAULT false,
  duration_seconds integer,
  views integer NOT NULL DEFAULT 0,
  likes integer NOT NULL DEFAULT 0,
  moderation_note text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_video_comments (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  video_id integer NOT NULL REFERENCES skillhub_skill_videos(id) ON DELETE CASCADE,
  author_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_skill_projects (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  owner_id integer NOT NULL REFERENCES skillhub_users(id),
  category_id integer REFERENCES skillhub_video_categories(id),
  title varchar(220) NOT NULL,
  summary varchar(320) NOT NULL,
  description text NOT NULL,
  role varchar(180),
  client_context varchar(220),
  project_year varchar(20),
  skills text,
  cover_url text,
  status project_status NOT NULL DEFAULT 'pending',
  is_featured boolean NOT NULL DEFAULT false,
  views integer NOT NULL DEFAULT 0,
  likes integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_project_media (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id integer NOT NULL REFERENCES skillhub_skill_projects(id) ON DELETE CASCADE,
  media_type project_media_type NOT NULL,
  media_url text NOT NULL,
  caption varchar(220),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_saved_projects (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  project_id integer NOT NULL REFERENCES skillhub_skill_projects(id) ON DELETE CASCADE,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS skillhub_saved_projects_user_project_idx ON skillhub_saved_projects (user_id, project_id);

CREATE TABLE IF NOT EXISTS skillhub_project_comments (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id integer NOT NULL REFERENCES skillhub_skill_projects(id) ON DELETE CASCADE,
  author_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_employee_follows (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  follower_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  followed_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS skillhub_follows_org_pair_idx ON skillhub_employee_follows (organization_id, follower_id, followed_id);

CREATE TABLE IF NOT EXISTS skillhub_assistance_requests (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  requester_id integer NOT NULL REFERENCES skillhub_users(id),
  expert_id integer NOT NULL REFERENCES skillhub_users(id),
  video_id integer REFERENCES skillhub_skill_videos(id),
  title varchar(220) NOT NULL,
  description text NOT NULL,
  requested_skill varchar(160),
  preferred_at timestamp,
  status request_status NOT NULL DEFAULT 'pending',
  rating integer,
  completed_at timestamp,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_request_messages (
  id serial PRIMARY KEY,
  request_id integer NOT NULL REFERENCES skillhub_assistance_requests(id) ON DELETE CASCADE,
  author_id integer NOT NULL REFERENCES skillhub_users(id),
  body text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_notifications (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  type varchar(80) NOT NULL,
  title varchar(220) NOT NULL,
  body text NOT NULL,
  target_video_id integer REFERENCES skillhub_skill_videos(id) ON DELETE SET NULL,
  read_at timestamp,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_saved_videos (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  video_id integer NOT NULL REFERENCES skillhub_skill_videos(id) ON DELETE CASCADE,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS skillhub_saved_videos_user_video_idx ON skillhub_saved_videos (user_id, video_id);

CREATE TABLE IF NOT EXISTS skillhub_point_transactions (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES skillhub_users(id) ON DELETE CASCADE,
  points integer NOT NULL,
  activity varchar(120) NOT NULL,
  reference_id varchar(120),
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_audit_logs (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_id integer REFERENCES skillhub_users(id) ON DELETE SET NULL,
  action varchar(120) NOT NULL,
  entity_type varchar(80) NOT NULL,
  entity_id varchar(120),
  metadata jsonb,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skillhub_organization_integrations (
  id serial PRIMARY KEY,
  organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  kind varchar(40) NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  config jsonb,
  last_tested_at timestamp,
  last_test_status varchar(40),
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS skillhub_integrations_org_kind_idx ON skillhub_organization_integrations (organization_id, kind);
