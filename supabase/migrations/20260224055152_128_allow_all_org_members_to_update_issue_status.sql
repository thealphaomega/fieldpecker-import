/*
  # Allow all org members to update issues

  ## Change
  - Updated the "Users can update assigned issues" policy to allow ANY authenticated
    member of the same organization to update issues (not just assigned users,
    reporters, or admins/managers).

  ## Reason
  - Users need to be able to change the status of an issue from the issue detail modal.
    Previously only assigned users, reporters, and admins could update — this was too
    restrictive for field users who need to move issues through statuses.
*/

DROP POLICY IF EXISTS "Users can update assigned issues" ON issues;

CREATE POLICY "Users can update issues in their org"
  ON issues
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
        AND users.org_id = issues.org_id
    )
  );
