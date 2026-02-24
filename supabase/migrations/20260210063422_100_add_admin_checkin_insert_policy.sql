/*
  # Add Admin Insert Policy for Check-ins

  1. Security Changes
    - Add INSERT policy for admins (client_admin, super_admin) to create checkins for users within their org
    - This allows admins to manually check in field agents from the dashboard

  2. Notes
    - Admins can only create checkins for users in their organization
    - The org_id is verified via the user's JWT app_metadata
    - This complements the existing user self-insert policy
*/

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
    ) IN ('super_admin', 'client_admin')
  );
