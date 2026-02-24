/*
  # Backfill issue status_id from legacy text status field

  ## Problem
  Issues created before the custom statuses system was fully wired up have a
  text value in the `status` column (e.g. "new") but `status_id` is NULL.
  This causes the list view (which reads `status` text) to show "new" while
  the detail modal (which reads `status_id`) shows "No Status".

  ## Fix
  Temporarily disable the status-change history trigger (which requires auth.uid()
  and fails in migration context), backfill status_id from the matching
  issue_statuses row by name, then re-enable the trigger.

  No history rows are written for this bulk migration since it is a data-consistency
  fix rather than a user-initiated change.
*/

ALTER TABLE issues DISABLE TRIGGER trigger_track_issue_status_changes;
ALTER TABLE issues DISABLE TRIGGER trigger_track_comprehensive_issue_changes;

UPDATE issues i
SET status_id = s.id
FROM issue_statuses s
WHERE i.status_id IS NULL
  AND i.org_id = s.org_id
  AND LOWER(i.status) = LOWER(s.name);

ALTER TABLE issues ENABLE TRIGGER trigger_track_issue_status_changes;
ALTER TABLE issues ENABLE TRIGGER trigger_track_comprehensive_issue_changes;
