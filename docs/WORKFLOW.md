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

## Milestones 5-8: local review pipeline

The frontend consumes the integrated M4 webhook response. It runs deterministic M5 scoring, M6 draft generation and M7 claim checks in `shared/prospect-pipeline.ts`. M8 review state is stored in browser localStorage. No email is sent.

Set `NEXT_PUBLIC_N8N_M4_WEBHOOK_URL` to the integrated M4 webhook. `NEXT_PUBLIC_N8N_WEBHOOK_URL` is a legacy fallback. An M2 response has no research, so the review shows insufficient evidence. An M3 response has research but no signals, so the shared M4 extractor classifies it in the browser.

### Running without a deployed M4 webhook

`npm run webhook:local` (from `frontend/`) executes the exported M4 n8n workflow on `127.0.0.1:5679`, using live Google News RSS and the company website. It needs no account, key or paid service. It supports only the node types in that export and is a demo aid, not a replacement for n8n.

### Synthetic demo

The New prospect page has two buttons that load fictional research through the same M4-M8 code: one with a valid signal, one without. These runs never call the webhook and are labelled SYNTHETIC DEMO DATA.

### Checks

Run from `frontend/`: `npm run test`, `npm run typecheck`, `npm run lint`, `npm run build`. Do not run the typecheck during a build, because the build regenerates `.next/types`.

## M5 scoring

Each signal is scored from 0 to 100: business-problem alignment (35%), solution alignment (30%), signal relevance (20%) and evidence confidence (15%). Alignment is a word-overlap heuristic, not a probability, so synonyms score low. Signals without a usable source link, or whose headline credits the event to another company, are excluded. If none remain the result is `insufficient-evidence` with no score.

## M6 email generation

The draft is a deterministic template of 100-150 words using the prospect's name, designation and company, the strongest signal's headline, a hedged opportunity, the supplied value proposition and a call to action. Without an eligible signal no draft is produced.

## M7 claim validation

The subject and body are both checked. Exempt text is limited to the generator's exact wording, greetings and sign-offs, hedged or courtesy sentences with no specifics, and the seller's own offering text. Everything else is a claim:

- `supported`: the same words in the same order as a finding, with no added certainty
- `partially-supported`: most words match, but wording was added, reordered or made more certain
- `unsupported`: no match, an invented number, or a contradiction
- `unverifiable`: a statement about the sender, or no accessible research

Only `supported` drafts can be approved. This is a lexical safeguard, not a semantic verifier, so reviewers must still read the evidence.

## M8 approval

Runs start pending. Saving an edit or regenerating revalidates and returns the draft to pending. A rejected draft must be edited or regenerated before approval. A stored approval is rechecked when the page loads. The last run and its decisions stay in that browser only; they are not server-side or shared between devices.
