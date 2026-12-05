CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  filename TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================================
-- Global Tables (Users, Sessions, OAuth States, Groups, Memberships)
-- =====================================================================

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE,
  password_hash TEXT,
  google_sub TEXT UNIQUE,
  telegram_id TEXT UNIQUE,
  telegram_username TEXT,
  nickname TEXT NOT NULL,
  avatar_url TEXT,
  avatar_frame TEXT NOT NULL DEFAULT 'none',
  stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  invite_code TEXT,
  redirect_to TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  institution_type TEXT NOT NULL DEFAULT 'university' CHECK (institution_type IN ('university', 'college', 'school', 'custom')),
  description TEXT NOT NULL DEFAULT '',
  invite_code TEXT UNIQUE NOT NULL,
  invite_enabled BOOLEAN NOT NULL DEFAULT true,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_groups_slug ON groups (slug) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_groups_invite_code ON groups (invite_code) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS group_members (
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'moderator', 'member')),
  group_title TEXT NOT NULL DEFAULT 'Студент',
  selected_subgroup_id TEXT,
  visited_pair_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON group_members (user_id, group_id);

-- =====================================================================
-- Tenant-Scoped Tables (Strictly protected by PostgreSQL RLS)
-- =====================================================================

CREATE TABLE IF NOT EXISTS schedule_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  day TEXT NOT NULL CHECK (day IN ('mon', 'tue', 'wed', 'thu', 'fri', 'sat')),
  slot_id INTEGER NOT NULL,
  week_type TEXT NOT NULL DEFAULT 'all' CHECK (week_type IN ('all', 'num', 'denom')),
  name TEXT NOT NULL,
  teacher TEXT NOT NULL DEFAULT '',
  zoom_url TEXT,
  meet_url TEXT,
  teams_url TEXT,
  classroom_url TEXT,
  notes TEXT,
  room TEXT,
  is_holiday BOOLEAN NOT NULL DEFAULT false,
  subgroup_id TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_schedule_group_day ON schedule_items (group_id, day, slot_id);

CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_nickname TEXT NOT NULL DEFAULT 'Студент',
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  tag TEXT NOT NULL DEFAULT 'general',
  color TEXT NOT NULL DEFAULT 'emerald',
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notes_group_updated ON notes (group_id, is_pinned DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  role_label TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'other',
  phone TEXT NOT NULL,
  secondary_phone TEXT,
  email TEXT,
  telegram TEXT,
  room TEXT,
  notes TEXT,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contacts_group_pinned ON contacts (group_id, is_pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS teachers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  department TEXT,
  email TEXT,
  phone TEXT,
  telegram TEXT,
  viber TEXT,
  office TEXT,
  notes TEXT,
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_teachers_group_name ON teachers (group_id, name);

CREATE TABLE IF NOT EXISTS teacher_votes (
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vote TEXT NOT NULL CHECK (vote IN ('like', 'dislike')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (teacher_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_teacher_votes_group_teacher ON teacher_votes (group_id, teacher_id);

CREATE TABLE IF NOT EXISTS teacher_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_nickname TEXT NOT NULL DEFAULT 'Студент',
  text TEXT NOT NULL,
  rating TEXT NOT NULL DEFAULT 'neutral' CHECK (rating IN ('like', 'dislike', 'neutral')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_teacher_comments_group_teacher ON teacher_comments (group_id, teacher_id, created_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('order', 'offer')),
  title TEXT NOT NULL,
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  work_type TEXT NOT NULL DEFAULT 'other',
  description TEXT NOT NULL,
  price TEXT,
  is_negotiable BOOLEAN NOT NULL DEFAULT false,
  deadline TEXT,
  telegram_username TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT 'Студент',
  is_anonymous BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_group_created ON marketplace_items (group_id, created_at DESC);

-- =====================================================================
-- Row-Level Security (RLS) Enforcement on ALL Tenant-Scoped Tables
-- =====================================================================

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'schedule_items',
    'notes',
    'contacts',
    'teachers',
    'teacher_votes',
    'teacher_comments',
    'marketplace_items'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (group_id = NULLIF(current_setting(''app.current_group_id'', true), '''')::uuid) WITH CHECK (group_id = NULLIF(current_setting(''app.current_group_id'', true), '''')::uuid)',
      tbl
    );
  END LOOP;
END $$;

-- Grant least-privilege runtime permissions to unihub_v2_app (if role exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'unihub_v2_app') THEN
    GRANT USAGE ON SCHEMA public TO unihub_v2_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO unihub_v2_app;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO unihub_v2_app;
  END IF;
END $$;
