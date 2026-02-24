/*
  # Add Heat Map Performance Indexes

  1. Performance Optimizations
    - Add index on `customers.latitude` and `customers.longitude` for geospatial queries
    - Add index on `customers.org_id` with latitude/longitude NOT NULL filters
    - Add composite index on `form_submissions.agent_id` and `submitted_at` for date range queries
    - Add index on `issues.customer_id` and `status` for quick issue lookup

  2. Purpose
    - Dramatically improve heat map loading performance
    - Speed up customer location queries
    - Optimize form submission date range filtering
    - Accelerate issue lookups by customer

  ## Notes
  - These indexes target the most common queries in the Heat Map Dashboard
  - Geospatial indexes improve location-based filtering
  - Composite indexes reduce query time for multi-column lookups
*/

-- Index for geospatial queries on customers table
CREATE INDEX IF NOT EXISTS idx_customers_location 
  ON customers (latitude, longitude) 
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

-- Index for org-specific customer queries with location data
CREATE INDEX IF NOT EXISTS idx_customers_org_location 
  ON customers (org_id, is_active) 
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

-- Composite index for form submissions by agent and date
CREATE INDEX IF NOT EXISTS idx_form_submissions_agent_date 
  ON form_submissions (agent_id, submitted_at DESC);

-- Index for form submissions date range queries
CREATE INDEX IF NOT EXISTS idx_form_submissions_date 
  ON form_submissions (submitted_at DESC);

-- Composite index for issues by customer and status
CREATE INDEX IF NOT EXISTS idx_issues_customer_status 
  ON issues (customer_id, status) 
  WHERE status IN ('new', 'assigned', 'in_progress', 'on_hold');