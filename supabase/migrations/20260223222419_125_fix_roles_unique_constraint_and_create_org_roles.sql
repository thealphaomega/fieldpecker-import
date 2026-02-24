/*
  # Fix roles unique constraint and create org-specific roles

  ## Summary
  The roles table had UNIQUE(name) which prevents multiple orgs from having a role
  with the same internal name (e.g. "hq", "field_supervisor"). This must be changed
  to UNIQUE(name, org_id) so each org can have its own copy of each role type.

  Then all shared roles (org_id = NULL, except super_admin and client_admin) are
  duplicated per organisation and all users are reassigned to their org's copy.

  ## Step 1 — Fix unique constraint
  Drop UNIQUE(name), add UNIQUE(name, org_id) allowing NULL org_id to be non-unique
  (super_admin and client_admin remain global).

  ## Step 2 — Create per-org copies of shared roles

  ## Step 3 — Reassign users to their org's role copy

  ## Step 4 — Delete old shared role records
*/

-- Step 1: Replace global unique constraint with per-org unique constraint
ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_name_key;
ALTER TABLE roles ADD CONSTRAINT roles_name_org_id_key UNIQUE (name, org_id);

-- Step 2 + 3 + 4: Create org roles, reassign users, delete shared roles
DO $$
DECLARE
  v_centenary_id  uuid := 'b376120e-3fba-4f56-9627-ef8d169f0a15';
  v_saracen_id    uuid := 'fd326075-6c55-4150-b969-7161a1e14b61';
  v_stanbic_id    uuid := '5b72741c-292f-47a9-a58c-c4f6a8459e09';
  v_absa_id       uuid := '84d67363-c180-4c4c-8840-956aeeea2ade';
  v_hfb_id        uuid := 'b19b32e7-3f2a-45ba-94b7-7a239d94f8c3';

  v_shared_hq     uuid := 'a0f208ca-2763-4861-8632-ce5e3643f914';
  v_shared_rss    uuid := 'c28c576e-1e2b-42cb-99aa-8e1fd2a50224';
  v_shared_rm     uuid := '73076a14-db5f-417b-aeb6-23864f41c827';
  v_shared_bm     uuid := '0c4ae69d-8a1f-4154-b765-640eeb67019f';
  v_shared_fs     uuid := '33519e21-eb5b-41c8-bf8d-41bad7c2fd46';

  v_cent_hq  uuid; v_sara_hq  uuid; v_stan_hq  uuid; v_absa_hq  uuid; v_hfb_hq  uuid;
  v_cent_rss uuid; v_sara_rss uuid; v_stan_rss uuid; v_absa_rss uuid; v_hfb_rss uuid;
  v_cent_rm  uuid; v_sara_rm  uuid; v_stan_rm  uuid; v_absa_rm  uuid; v_hfb_rm  uuid;
  v_cent_bm  uuid; v_sara_bm  uuid; v_stan_bm  uuid; v_absa_bm  uuid; v_hfb_bm  uuid;
  v_cent_fs  uuid; v_sara_fs  uuid; v_stan_fs  uuid; v_absa_fs  uuid; v_hfb_fs  uuid;

  v_sara_bo  uuid; v_stan_bo  uuid; v_absa_bo  uuid; v_hfb_bo  uuid;
  v_sara_bsm uuid; v_stan_bsm uuid; v_absa_bsm uuid; v_hfb_bsm uuid;
  v_sara_fa  uuid; v_stan_fa  uuid; v_absa_fa  uuid; v_hfb_fa  uuid;

BEGIN

  -- ======================== CENTENARY BANK ========================
  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_centenary_id, permissions, description FROM roles WHERE id = v_shared_hq
  RETURNING id INTO v_cent_hq;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_centenary_id, permissions, description FROM roles WHERE id = v_shared_rss
  RETURNING id INTO v_cent_rss;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_centenary_id, permissions, description FROM roles WHERE id = v_shared_rm
  RETURNING id INTO v_cent_rm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_centenary_id, permissions, description FROM roles WHERE id = v_shared_bm
  RETURNING id INTO v_cent_bm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_centenary_id, permissions, description FROM roles WHERE id = v_shared_fs
  RETURNING id INTO v_cent_fs;

  -- ======================== SARACEN UGANDA LTD ========================
  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_saracen_id, permissions, description FROM roles WHERE id = v_shared_hq
  RETURNING id INTO v_sara_hq;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_saracen_id, permissions, description FROM roles WHERE id = v_shared_rss
  RETURNING id INTO v_sara_rss;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_saracen_id, permissions, description FROM roles WHERE id = v_shared_rm
  RETURNING id INTO v_sara_rm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_saracen_id, permissions, description FROM roles WHERE id = v_shared_bm
  RETURNING id INTO v_sara_bm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_saracen_id, permissions, description FROM roles WHERE id = v_shared_fs
  RETURNING id INTO v_sara_fs;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_saracen_id, permissions, description
  FROM roles WHERE name = 'backoffice' AND org_id = v_centenary_id
  RETURNING id INTO v_sara_bo;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_saracen_id, permissions, description
  FROM roles WHERE name = 'bsm' AND org_id = v_centenary_id
  RETURNING id INTO v_sara_bsm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_saracen_id, permissions, description
  FROM roles WHERE name = 'field_agent' AND org_id = v_centenary_id
  RETURNING id INTO v_sara_fa;

  -- ======================== STANBIC BANK UGANDA ========================
  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_stanbic_id, permissions, description FROM roles WHERE id = v_shared_hq
  RETURNING id INTO v_stan_hq;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_stanbic_id, permissions, description FROM roles WHERE id = v_shared_rss
  RETURNING id INTO v_stan_rss;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_stanbic_id, permissions, description FROM roles WHERE id = v_shared_rm
  RETURNING id INTO v_stan_rm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_stanbic_id, permissions, description FROM roles WHERE id = v_shared_bm
  RETURNING id INTO v_stan_bm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_stanbic_id, permissions, description FROM roles WHERE id = v_shared_fs
  RETURNING id INTO v_stan_fs;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_stanbic_id, permissions, description
  FROM roles WHERE name = 'backoffice' AND org_id = v_centenary_id
  RETURNING id INTO v_stan_bo;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_stanbic_id, permissions, description
  FROM roles WHERE name = 'bsm' AND org_id = v_centenary_id
  RETURNING id INTO v_stan_bsm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_stanbic_id, permissions, description
  FROM roles WHERE name = 'field_agent' AND org_id = v_centenary_id
  RETURNING id INTO v_stan_fa;

  -- ======================== ABSA BANK UGANDA LIMITED ========================
  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_absa_id, permissions, description FROM roles WHERE id = v_shared_hq
  RETURNING id INTO v_absa_hq;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_absa_id, permissions, description FROM roles WHERE id = v_shared_rss
  RETURNING id INTO v_absa_rss;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_absa_id, permissions, description FROM roles WHERE id = v_shared_rm
  RETURNING id INTO v_absa_rm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_absa_id, permissions, description FROM roles WHERE id = v_shared_bm
  RETURNING id INTO v_absa_bm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_absa_id, permissions, description FROM roles WHERE id = v_shared_fs
  RETURNING id INTO v_absa_fs;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_absa_id, permissions, description
  FROM roles WHERE name = 'backoffice' AND org_id = v_centenary_id
  RETURNING id INTO v_absa_bo;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_absa_id, permissions, description
  FROM roles WHERE name = 'bsm' AND org_id = v_centenary_id
  RETURNING id INTO v_absa_bsm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_absa_id, permissions, description
  FROM roles WHERE name = 'field_agent' AND org_id = v_centenary_id
  RETURNING id INTO v_absa_fa;

  -- ======================== HOUSING FINANCE BANK ========================
  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_hfb_id, permissions, description FROM roles WHERE id = v_shared_hq
  RETURNING id INTO v_hfb_hq;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_hfb_id, permissions, description FROM roles WHERE id = v_shared_rss
  RETURNING id INTO v_hfb_rss;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_hfb_id, permissions, description FROM roles WHERE id = v_shared_rm
  RETURNING id INTO v_hfb_rm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_hfb_id, permissions, description FROM roles WHERE id = v_shared_bm
  RETURNING id INTO v_hfb_bm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_hfb_id, permissions, description FROM roles WHERE id = v_shared_fs
  RETURNING id INTO v_hfb_fs;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_hfb_id, permissions, description
  FROM roles WHERE name = 'backoffice' AND org_id = v_centenary_id
  RETURNING id INTO v_hfb_bo;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_hfb_id, permissions, description
  FROM roles WHERE name = 'bsm' AND org_id = v_centenary_id
  RETURNING id INTO v_hfb_bsm;

  INSERT INTO roles (name, display_name, level, org_id, permissions, description)
  SELECT name, display_name, level, v_hfb_id, permissions, description
  FROM roles WHERE name = 'field_agent' AND org_id = v_centenary_id
  RETURNING id INTO v_hfb_fa;

  -- ======================== REASSIGN USERS ========================
  UPDATE users SET role_id = v_cent_hq  WHERE org_id = v_centenary_id AND role_id = v_shared_hq;
  UPDATE users SET role_id = v_cent_rss WHERE org_id = v_centenary_id AND role_id = v_shared_rss;
  UPDATE users SET role_id = v_cent_rm  WHERE org_id = v_centenary_id AND role_id = v_shared_rm;
  UPDATE users SET role_id = v_cent_bm  WHERE org_id = v_centenary_id AND role_id = v_shared_bm;
  UPDATE users SET role_id = v_cent_fs  WHERE org_id = v_centenary_id AND role_id = v_shared_fs;

  UPDATE users SET role_id = v_sara_hq  WHERE org_id = v_saracen_id AND role_id = v_shared_hq;
  UPDATE users SET role_id = v_sara_rss WHERE org_id = v_saracen_id AND role_id = v_shared_rss;
  UPDATE users SET role_id = v_sara_rm  WHERE org_id = v_saracen_id AND role_id = v_shared_rm;
  UPDATE users SET role_id = v_sara_bm  WHERE org_id = v_saracen_id AND role_id = v_shared_bm;
  UPDATE users SET role_id = v_sara_fs  WHERE org_id = v_saracen_id AND role_id = v_shared_fs;

  UPDATE users SET role_id = v_stan_hq  WHERE org_id = v_stanbic_id AND role_id = v_shared_hq;
  UPDATE users SET role_id = v_stan_rss WHERE org_id = v_stanbic_id AND role_id = v_shared_rss;
  UPDATE users SET role_id = v_stan_rm  WHERE org_id = v_stanbic_id AND role_id = v_shared_rm;
  UPDATE users SET role_id = v_stan_bm  WHERE org_id = v_stanbic_id AND role_id = v_shared_bm;
  UPDATE users SET role_id = v_stan_fs  WHERE org_id = v_stanbic_id AND role_id = v_shared_fs;

  -- ======================== DELETE SHARED ROLES ========================
  DELETE FROM roles WHERE id IN (
    v_shared_hq, v_shared_rss, v_shared_rm, v_shared_bm, v_shared_fs
  );

END $$;
