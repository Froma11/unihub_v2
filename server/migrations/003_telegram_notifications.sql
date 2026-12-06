-- Per-user Telegram class reminders & deduplication log

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS telegram_notifications JSONB NOT NULL DEFAULT '{"enabled":false,"leadMinutes":10}'::jsonb;

CREATE TABLE IF NOT EXISTS telegram_notification_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  schedule_item_id UUID NOT NULL REFERENCES schedule_items(id) ON DELETE CASCADE,
  notify_date DATE NOT NULL,
  lead_minutes INTEGER NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, schedule_item_id, notify_date, lead_minutes)
);

CREATE INDEX IF NOT EXISTS idx_tg_notif_log_sent_at
  ON telegram_notification_log (sent_at);

ALTER TABLE telegram_notification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE telegram_notification_log FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON telegram_notification_log;
CREATE POLICY tenant_isolation ON telegram_notification_log
  USING (group_id = NULLIF(current_setting('app.current_group_id', true), '')::uuid)
  WITH CHECK (group_id = NULLIF(current_setting('app.current_group_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'unihub_v2_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO unihub_v2_app;
  END IF;
END $$;
