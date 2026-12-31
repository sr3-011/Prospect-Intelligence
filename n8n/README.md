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

## Milestone 3: public research collection

Importable workflow:

- `workflows/prospect-intelligence-webhook.json`

This workflow preserves Milestone 2 input validation and run ID generation, then adds:

- Google News RSS collection
- Optional public company website retrieval
- RSS and website output normalisation
- URL- and title-based deduplication
- Structured `ResearchSource` and `ResearchFinding` results
- `completed`, `partial`, `empty`, or `failed` research status

### Source behavior

- RSS publication dates are used only when Google News supplies one.
- Website titles and descriptions come only from the accessible public page.
- No publication date or finding is invented.
- Source failures are recorded and do not stop other source collection.

### Updating the published workflow

Do not edit the live workflow silently.

1. In n8n Cloud, open the existing workflow.
2. Export a backup copy first.
3. Import `workflows/prospect-intelligence-webhook.json` as a separate workflow.
4. Test with the Delhivery website URL.
5. Replace the production webhook URL only after validation.
6. Activate only after successful test executions.

The live workflow remains unchanged until the import is explicitly reviewed.
