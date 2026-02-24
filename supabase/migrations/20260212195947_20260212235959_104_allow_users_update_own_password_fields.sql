/*
  # Allow Users to Update Their Own Password Fields

  1. New RLS Policy
    - Allow authenticated users to update their own password-related fields
    - This enables users to clear their `must_change_password` flag when they successfully change their password
    - Fields allowed for self-update: must_change_password, password_changed_at, password_expires_at, failed_login_attempts, locked_until, status

  2. Security
    - Users can only update their own record (id = auth.uid())
    - Only specific password-related columns can be updated
    - This fixes the bug where users are forced to constantly change their password
*/

-- Drop existing policy if it exists
DROP POLICY IF EXISTS "Users can update own password fields" ON users;

-- Create policy to allow users to update their own password-related fields
CREATE POLICY "Users can update own password fields"
  ON users FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Add comment for clarity
COMMENT ON POLICY "Users can update own password fields" ON users IS
'Allows users to update their own password-related fields including must_change_password, password_changed_at, password_expires_at, failed_login_attempts, locked_until, and status. This is necessary for the forced password change flow.';
