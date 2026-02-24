/*
  # Grant Check-in Access to BSM and Back Office Support Manager

  1. Policy Updates
    - Update "Admins can view all org checkins" policy to include 'bsm' and 'backoffice' roles
    - Update "Admins can update org checkins" policy to include 'bsm' and 'backoffice' roles
    - Update "Admins can insert org checkins" policy to include 'bsm' and 'backoffice' roles

  2. Changes
    - BSM (Business Support Manager) can now view, update, and create check-ins for their organization
    - Back Office Support Manager can now view, update, and create check-ins for their organization
    - These roles will have the same check-in management capabilities as client_admin

  3. Security Notes
    - Access is still scoped to the user's organization via org_id
    - All existing restrictions remain in place
    - Field agents can still manage their own check-ins as before
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Admins can view all org checkins" ON checkins;
DROP POLICY IF EXISTS "Admins can update org checkins" ON checkins;
DROP POLICY IF EXISTS "Admins can insert org checkins" ON checkins;

-- Recreate "Admins can view all org checkins" policy with BSM and backoffice
CREATE POLICY "Admins can view all org checkins"
  ON checkins
  FOR SELECT
  TO authenticated
  USING (
    org_id = (
      coalesce(
        current_setting('request.jwt.claims', true)::json->'app_metadata'->>'org_id',
        ''
      )
    )::uuid
    AND coalesce(
      current_setting('request.jwt.claims', true)::json->'app_metadata'->>'role',
      ''
    ) IN ('super_admin', 'client_admin', 'bsm', 'backoffice')
  );

-- Recreate "Admins can update org checkins" policy with BSM and backoffice
CREATE POLICY "Admins can update org checkins"
  ON checkins
  FOR UPDATE
  TO authenticated
  USING (
    org_id = (
      coalesce(
        current_setting('request.jwt.claims', true)::json->'app_metadata'->>'org_id',
        ''
      )
    )::uuid
    AND coalesce(
      current_setting('request.jwt.claims', true)::json->'app_metadata'->>'role',
      ''
    ) IN ('super_admin', 'client_admin', 'bsm', 'backoffice')
  )
  WITH CHECK (
    org_id = (
      coalesce(
        current_setting('request.jwt.claims', true)::json->'app_metadata'->>'org_id',
        ''
      )
    )::uuid
    AND coalesce(
      current_setting('request.jwt.claims', true)::json->'app_metadata'->>'role',
      ''
    ) IN ('super_admin', 'client_admin', 'bsm', 'backoffice')
  );

-- Recreate "Admins can insert org checkins" policy with BSM and backoffice
CREATE POLICY "Admins can insert org checkins"
  ON checkins
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 
      FROM users 
      WHERE users.id = checkins.user_id 
        AND users.org_id = (
          coalesce(
            current_setting('request.jwt.claims', true)::json->'app_metadata'->>'org_id',
            ''
          )
        )::uuid
    )
    AND coalesce(
      current_setting('request.jwt.claims', true)::json->'app_metadata'->>'role',
      ''
    ) IN ('super_admin', 'client_admin', 'bsm', 'backoffice')
  );
