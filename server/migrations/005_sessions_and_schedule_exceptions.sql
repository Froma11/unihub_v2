-- Add Google link state owner, session device metadata, single-date schedule exceptions,
-- and nullable schedule_item_id + exception_id in telegram_notification_log.

ALTER TABLE oauth_states
  ADD COLUMN IF NOT EXISTS link_user_id UUID REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS user_agent TEXT,
  ADD COLUMN IF NOT EXISTS ip_address TEXT;

CREATE TABLE IF NOT EXISTS schedule_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('cancel', 'reschedule', 'extra')),
  exception_date DATE NOT NULL,
  target_schedule_item_id UUID REFERENCES schedule_items(id) ON DELETE CASCADE,
  new_date DATE,
  slot_id INTEGER,
  name TEXT,
  teacher TEXT,
  zoom_url TEXT,
  meet_url TEXT,
  teams_url TEXT,
  classroom_url TEXT,
  notes TEXT,
  room TEXT,
  subgroup_id TEXT,
  reason TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_schedule_exceptions_group_dates
  ON schedule_exceptions (group_id, exception_date, new_date);

CREATE UNIQUE INDEX IF NOT EXISTS uq_schedule_exception_item_date
  ON schedule_exceptions (group_id, target_schedule_item_id, exception_date)
  WHERE target_schedule_item_id IS NOT NULL;

ALTER TABLE schedule_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_exceptions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON schedule_exceptions;
CREATE POLICY tenant_isolation ON schedule_exceptions
  USING (group_id = NULLIF(current_setting('app.current_group_id', true), '')::uuid)
  WITH CHECK (group_id = NULLIF(current_setting('app.current_group_id', true), '')::uuid);

ALTER TABLE telegram_notification_log
  ALTER COLUMN schedule_item_id DROP NOT NULL;

ALTER TABLE telegram_notification_log
  ADD COLUMN IF NOT EXISTS exception_id UUID REFERENCES schedule_exceptions(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tg_notif_log_exception
  ON telegram_notification_log (user_id, exception_id, notify_date, lead_minutes)
  WHERE exception_id IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'unihub_v2_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO unihub_v2_app;
  END IF;
END $$;
