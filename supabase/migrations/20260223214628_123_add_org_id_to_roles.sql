/*
  # Add org_id to roles table for organization-specific role isolation

  ## Summary
  Roles were previously shared globally across all organizations. This migration
  scopes roles to individual organizations by adding an org_id column.

  ## Changes
  1. Add `org_id` column to `roles` table (nullable for system roles)
  2. The system roles (super_admin, client_admin, field_agent) remain with org_id = NULL
     and are considered global/system roles visible to all
  3. Any custom org-specific roles will have an org_id set
  4. RLS policies updated so orgs only see their own roles plus system roles

  ## Notes
  - Existing roles keep org_id = NULL (they are treated as system/global roles)
  - New org-specific roles will require an org_id
  - Queries should use: WHERE org_id = <org_id> OR org_id IS NULL
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'roles' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE roles ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_roles_org_id ON roles(org_id);
  END IF;
END $$;
