# Zamp Prospect Intelligence

Independent AI Solutions Associate case-study prototype. It prepares evidence-backed prospect research and a review-ready outreach draft; it does not send email automatically.

## Repository state

This is **Milestone 0**: repository structure and architecture only. There is no runnable application yet.

## Planned structure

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

No dependencies or secrets are configured in Milestone 0.
