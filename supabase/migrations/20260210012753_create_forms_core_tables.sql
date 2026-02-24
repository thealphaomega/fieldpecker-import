/*
  # Create Forms Module - Core Tables

  1. New Tables
    - `forms` - Form templates with configuration
    - `form_submissions_log` - Monthly tracking of agent submissions per form
    - `form_submissions` - Individual form submissions
    - `form_customer_attachments` - Forms attached to specific customers

  2. Key Features
    - Forms can be attached to specific customers based on criteria
    - Monthly cycle tracking per customer+form combination
    - Configurable freeze periods between submissions
    - GPS tracking for field submissions
    - Support for dynamic form fields

  3. Security
    - RLS policies will be added in next migration
    - All tables enable RLS by default
*/

-- Forms table
CREATE TABLE IF NOT EXISTS forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  form_name text NOT NULL,
  form_description text,
  form_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  
  -- Visibility & attachment settings
  attach_to_customer boolean DEFAULT false,
  
  -- Cycle management
  cycles_per_month integer DEFAULT 1,
  enable_freeze boolean DEFAULT false,
  cycle_freeze_duration interval DEFAULT '1 day'::interval,
  
  -- Status
  is_active boolean DEFAULT true,
  
  -- Audit fields
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  CONSTRAINT positive_cycles CHECK (cycles_per_month > 0)
);

ALTER TABLE forms ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_forms_org_id ON forms(org_id);
CREATE INDEX IF NOT EXISTS idx_forms_active ON forms(is_active) WHERE is_active = true;

-- Form submissions log (monthly tracking)
CREATE TABLE IF NOT EXISTS form_submissions_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  
  -- Monthly tracking
  tracking_month date NOT NULL,
  submissions_this_month integer DEFAULT 0,
  max_cycles_allowed integer NOT NULL,
  
  -- Freeze state
  is_frozen boolean DEFAULT false,
  freeze_expires_at timestamptz,
  last_submission_at timestamptz,
  
  -- Config snapshot (stored for historical accuracy)
  config_snapshot jsonb DEFAULT '{}'::jsonb,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  CONSTRAINT unique_form_agent_month UNIQUE(form_id, agent_id, tracking_month)
);

ALTER TABLE form_submissions_log ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_log_form_agent ON form_submissions_log(form_id, agent_id);
CREATE INDEX IF NOT EXISTS idx_log_tracking_month ON form_submissions_log(tracking_month);

-- Form submissions
CREATE TABLE IF NOT EXISTS form_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  log_id uuid REFERENCES form_submissions_log(id) ON DELETE SET NULL,
  
  -- Submission data
  submission_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  cycle_number integer NOT NULL,
  
  -- Location tracking
  latitude double precision,
  longitude double precision,
  
  -- Status workflow
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  
  -- Audit trail
  submitted_at timestamptz DEFAULT now(),
  submitted_by uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
  review_notes text,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE form_submissions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_submissions_form_id ON form_submissions(form_id);
CREATE INDEX IF NOT EXISTS idx_submissions_agent_id ON form_submissions(agent_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON form_submissions(status);
CREATE INDEX IF NOT EXISTS idx_submissions_submitted_at ON form_submissions(submitted_at);
CREATE INDEX IF NOT EXISTS idx_submissions_cycle ON form_submissions(form_id, agent_id, cycle_number);

-- Form customer attachments
CREATE TABLE IF NOT EXISTS form_customer_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  
  -- Visibility criteria
  criteria jsonb DEFAULT '{}'::jsonb,
  
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  CONSTRAINT unique_form_customer UNIQUE(form_id, customer_id)
);

ALTER TABLE form_customer_attachments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_attachments_form_id ON form_customer_attachments(form_id);
CREATE INDEX IF NOT EXISTS idx_attachments_customer_id ON form_customer_attachments(customer_id);
CREATE INDEX IF NOT EXISTS idx_attachments_active ON form_customer_attachments(is_active) WHERE is_active = true;