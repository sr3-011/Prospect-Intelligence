# n8n workflows

This folder contains n8n workflow exports and setup documentation.

## Milestone 2 webhook

The importable workflow is:

- `workflows/prospect-intelligence-webhook.json`

It accepts one POST prospect request and validates, normalizes, identifies, and returns a structured response. It does not collect research, call AI, generate email, or persist workflow runs.

## Workflow conventions

- The `prospectName`, `jobDesignation`, `companyName`, `productOrService`, and `valueProposition` fields are required.
- `companyWebsite` is optional and must be an HTTP or HTTPS URL when supplied.
- Valid requests receive `status: "accepted"` and a unique `run_id`.
- Invalid requests receive HTTP 400 and field-specific error details.
- Stage names use the shared workflow contract conventions.
