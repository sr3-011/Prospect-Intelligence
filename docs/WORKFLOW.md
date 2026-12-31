# Workflow Contract

## Submit request

The frontend calls `NEXT_PUBLIC_N8N_WEBHOOK_URL` with a `ProspectInput` payload.

## Stage response

The workflow returns a `WorkflowRun` containing:

- run identity and timestamps
- prospect input
- stage status and stage-specific output
- research sources and findings
- extracted signals and selected score
- email draft and validation result
- review status and error information

## Stage execution rules

- Stages execute in a declared sequence.
- A stage validates its input before processing.
- A stage validates its output before exposing it to the next stage.
- Failures include a stage name, public-safe message, retryability, and timestamp.
- No stage sends outreach.

## Review states

`draft`, `approved`, and `rejected` are the only supported human-review states in the base contract.
