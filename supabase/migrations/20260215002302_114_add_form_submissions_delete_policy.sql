/*
  # Add DELETE policy for form submissions

  1. Security Changes
    - Add DELETE policy on `form_submissions` for `client_admin` role
    - Only client admins can delete form submissions within their own organization
    - Policy verifies org membership via the `agent_id` -> `customers.org_id` relationship
      and checks JWT app_metadata role is `client_admin`
*/

CREATE POLICY "Client admins can delete form submissions"
  ON form_submissions FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = form_submissions.agent_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
    AND (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'client_admin'
  );
