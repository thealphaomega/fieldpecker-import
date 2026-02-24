/*
  # Auto-seed org-specific roles when a new organisation is created

  ## Summary
  Since all roles (except super_admin and client_admin) must be org-scoped,
  every new organisation needs a default set of roles seeded automatically
  when it is first created.

  ## Changes
  - Creates a function `seed_default_roles_for_org(org_id)` that inserts the
    standard role set for a given organisation
  - Creates a trigger `on_org_created_seed_roles` on the organizations table
    that fires AFTER INSERT and calls the seed function

  ## Default roles seeded per org
  Level 2  - hq                    (Head Quarters)
  Level 3  - regional_sales_supervisor (Regional Manager)
  Level 4  - regional_manager      (Regional Manager)
  Level 5  - branch_manager        (Branch Manager)
  Level 6  - field_supervisor      (Field Supervisor)
  Level 7  - field_agent           (Field Agent)
  Level 3  - backoffice            (Back Office Support Manager)
  Level 3  - bsm                   (Business Support Manager)

  The display_name values are generic defaults — org admins can rename them
  via the Roles Manager.
*/

CREATE OR REPLACE FUNCTION seed_default_roles_for_org(p_org_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  VALUES
    ('hq',                       'Head Quarters (HQ)',              2, p_org_id, '{}'::jsonb, 'Executive level access'),
    ('regional_sales_supervisor','Regional Sales Supervisor',        3, p_org_id, '{}'::jsonb, 'Manages multiple regions'),
    ('backoffice',               'Back Office Support Manager',      3, p_org_id, '{}'::jsonb, 'Back office operations'),
    ('bsm',                      'Business Support Manager',         3, p_org_id, '{}'::jsonb, 'Business support operations'),
    ('regional_manager',         'Regional Manager',                 4, p_org_id, '{}'::jsonb, 'Manages a region'),
    ('branch_manager',           'Branch Manager',                   5, p_org_id, '{}'::jsonb, 'Manages a branch or zone'),
    ('field_supervisor',         'Field Supervisor',                 6, p_org_id, '{}'::jsonb, 'Supervises field agents'),
    ('field_agent',              'Field Agent',                      7, p_org_id, '{}'::jsonb, 'Front-line field worker')
  ON CONFLICT (name, org_id) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION trigger_seed_roles_on_org_created()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM seed_default_roles_for_org(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_org_created_seed_roles ON organizations;

CREATE TRIGGER on_org_created_seed_roles
  AFTER INSERT ON organizations
  FOR EACH ROW
  EXECUTE FUNCTION trigger_seed_roles_on_org_created();
