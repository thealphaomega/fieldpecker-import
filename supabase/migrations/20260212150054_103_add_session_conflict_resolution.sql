/*
  # Add Session Conflict Resolution System

  1. Changes
    - Add `conflict_status` enum type (none, challenged, pending)
    - Add `conflict_status` column to user_sessions table
    - Add `conflicting_session_id` column to track which session is in conflict
    - Add `conflict_initiated_at` timestamp to track when conflict started
    
  2. Purpose
    - Enable interactive session conflict resolution where both users can choose
    - Track which sessions are in conflict
    - Allow graceful handling of multi-session login attempts

  3. Notes
    - conflict_status='none': Normal active session
    - conflict_status='challenged': Existing session being challenged by new login
    - conflict_status='pending': New login waiting for conflict resolution
*/

-- Create conflict status enum
DO $$ BEGIN
  CREATE TYPE session_conflict_status AS ENUM ('none', 'challenged', 'pending');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Add conflict resolution columns to user_sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_sessions' AND column_name = 'conflict_status'
  ) THEN
    ALTER TABLE user_sessions 
    ADD COLUMN conflict_status session_conflict_status DEFAULT 'none';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_sessions' AND column_name = 'conflicting_session_id'
  ) THEN
    ALTER TABLE user_sessions 
    ADD COLUMN conflicting_session_id uuid REFERENCES user_sessions(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_sessions' AND column_name = 'conflict_initiated_at'
  ) THEN
    ALTER TABLE user_sessions 
    ADD COLUMN conflict_initiated_at timestamptz;
  END IF;
END $$;

-- Create index for conflict queries
CREATE INDEX IF NOT EXISTS idx_user_sessions_conflict_status 
ON user_sessions(conflict_status, user_id) 
WHERE conflict_status != 'none';

-- Update the enforce_single_session_on_login function to use conflict resolution
CREATE OR REPLACE FUNCTION enforce_single_session_on_login()
RETURNS TRIGGER AS $$
DECLARE
  v_org_config record;
  v_existing_session_id uuid;
BEGIN
  -- Get organization session configuration
  SELECT * INTO v_org_config
  FROM session_config
  WHERE org_id = NEW.org_id;

  -- Check if single session per account is enforced
  IF v_org_config.enforce_single_session_per_account THEN
    -- Check for existing active sessions for this user
    SELECT id INTO v_existing_session_id
    FROM user_sessions
    WHERE user_id = NEW.user_id
      AND id != NEW.id
      AND status = 'active'
      AND conflict_status = 'none'
    LIMIT 1;

    -- If existing session found, mark both for conflict resolution
    IF v_existing_session_id IS NOT NULL THEN
      -- Mark existing session as challenged
      UPDATE user_sessions
      SET conflict_status = 'challenged',
          conflicting_session_id = NEW.id,
          conflict_initiated_at = NOW()
      WHERE id = v_existing_session_id;

      -- Mark new session as pending
      UPDATE user_sessions
      SET conflict_status = 'pending',
          conflicting_session_id = v_existing_session_id,
          conflict_initiated_at = NOW()
      WHERE id = NEW.id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;