/*
  # Create Forms Module - RLS Policies

  1. Security Model
    - Super Admin: Full access to all forms across all orgs
    - Admin/Client Admin: Manage forms within their org
    - Users: View and submit assigned forms
    - Customers referenced in form_submissions must belong to same org

  2. RLS Policies
    - Forms: Admin can CRUD, users can view active forms
    - Form Submissions: Users can submit, admins can review
    - Form Submissions Log: Auto-managed, read-only for users
    - Form Customer Attachments: Admin manages, users view their own
*/

-- FORMS TABLE POLICIES
CREATE POLICY "Super admin full access to forms"
  ON forms FOR ALL
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'super_admin'
  );

CREATE POLICY "Admins can manage org forms"
  ON forms FOR ALL
  TO authenticated
  USING (
    org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    AND (auth.jwt() -> 'app_metadata' ->> 'role')::text IN ('admin', 'client_admin')
  );

CREATE POLICY "Users can view active org forms"
  ON forms FOR SELECT
  TO authenticated
  USING (
    org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    AND is_active = true
  );

-- FORM SUBMISSIONS LOG POLICIES
CREATE POLICY "Super admin full access to submissions log"
  ON form_submissions_log FOR ALL
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'super_admin'
  );

CREATE POLICY "Users can view their own submission logs"
  ON form_submissions_log FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = agent_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
  );

CREATE POLICY "Admins can view org submission logs"
  ON form_submissions_log FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = agent_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
    AND (auth.jwt() -> 'app_metadata' ->> 'role')::text IN ('admin', 'client_admin')
  );

-- FORM SUBMISSIONS POLICIES
CREATE POLICY "Super admin full access to form submissions"
  ON form_submissions FOR ALL
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'super_admin'
  );

CREATE POLICY "Users can view org form submissions"
  ON form_submissions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = agent_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
  );

CREATE POLICY "Users can insert form submissions"
  ON form_submissions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = agent_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
  );

CREATE POLICY "Admins can update form submissions"
  ON form_submissions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = agent_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
    AND (auth.jwt() -> 'app_metadata' ->> 'role')::text IN ('admin', 'client_admin')
  );

CREATE POLICY "Admins can delete form submissions"
  ON form_submissions FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = agent_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
    AND (auth.jwt() -> 'app_metadata' ->> 'role')::text IN ('admin', 'client_admin')
  );

-- FORM CUSTOMER ATTACHMENTS POLICIES
CREATE POLICY "Super admin full access to form attachments"
  ON form_customer_attachments FOR ALL
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role')::text = 'super_admin'
  );

CREATE POLICY "Admins can manage org form attachments"
  ON form_customer_attachments FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = customer_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
    AND (auth.jwt() -> 'app_metadata' ->> 'role')::text IN ('admin', 'client_admin')
  );

CREATE POLICY "Users can view their form attachments"
  ON form_customer_attachments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers
      WHERE customers.id = customer_id
      AND customers.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    )
  );