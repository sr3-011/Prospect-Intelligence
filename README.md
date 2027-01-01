# Zamp Prospect Intelligence

Independent AI Solutions Associate case-study prototype. It prepares evidence-backed prospect research and a review-ready outreach draft; it does not send email automatically.

## Repository state

Milestones 2-8 are implemented: prospect input, public research, signal extraction, fit scoring, email draft, claim validation and human approval. See `docs/WORKFLOW.md` for behaviour and limits.

## Run it

From `frontend/`, in PowerShell:

```powershell
npm install
npm run webhook:local   # terminal 1: runs the exported M4 workflow locally
```

```powershell
# terminal 2
$env:NEXT_PUBLIC_N8N_M4_WEBHOOK_URL="http://127.0.0.1:5679/webhook/zamp-prospect-intelligence-milestone-4"
npm run dev
```

To use n8n instead, import and activate the Milestone 4 workflow and set the variable to its production URL.

## Structure

- `frontend/` — Next.js UI and client-side data-access adapters.
- `n8n/` — importable n8n workflow exports and workflow documentation.
- `persistence/` — storage-independent repository interface and implementations.
- `shared/` — TypeScript contracts shared by the prototype.
- `contracts/` — JSON Schemas for webhook and workflow stage payloads.
- `docs/` — architecture and operational decisions.

## Technology decisions

- Next.js + TypeScript + Tailwind CSS for the frontend.
- n8n Cloud for workflow orchestration.
- Google News RSS and accessible public webpages for research.
- Replaceable free AI inference adapter, with a clearly labelled deterministic fallback.
- Supabase if practical; otherwise local persistence behind the same repository interface.

## Setup prerequisites

- Node.js 20 or newer
- npm 10 or newer
- Git
- An n8n instance for Milestone 2 and later

No paid API or secret is required.
