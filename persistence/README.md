# Persistence boundary

Persistence is not tied to a specific database in the base architecture.

## Required operations

- create or initialize a run
- update run state and stage outputs
- update human-review status
- get one run by ID
- list recent runs for the dashboard and history views

## Implementations

- Milestone 6 may begin with local JSON persistence.
- Supabase may replace the implementation if configured.
- UI and n8n code must depend on the operation contract, not on storage details.
