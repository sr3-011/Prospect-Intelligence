# Architecture

## System boundary

The Next.js frontend submits one prospect request to an n8n webhook. n8n owns orchestration, research, AI-assisted analysis, validation, and persistence. The frontend is responsible for presentation and human review.

```mermaid
flowchart LR
  U[Sales representative] --> F[Next.js frontend]
  F -->|HTTPS webhook| N[n8n workflow]
  N --> R[Public research sources]
  N --> A[Replaceable inference provider]
  N --> P[Persistence adapter]
  P --> F
```

## Stage responsibilities

1. **Input normalisation** — validate and normalise incoming prospect data; generate a run ID.
2. **Research collection** — retrieve public company evidence and preserve source metadata.
3. **Research cleaning** — deduplicate, date-normalise, filter stale or irrelevant evidence.
4. **Signal extraction** — separate facts from inferences and associate implications with evidence.
5. **Relevance scoring** — calculate a transparent 0–100 score and explanation.
6. **Personalisation** — generate an editable email draft from approved evidence.
7. **Validation** — check claims, source availability, recency, and relevance.
8. **Persistence** — save immutable run data and review state through an implementation-independent repository.
9. **Human review** — permit edit, approval, or rejection; no automatic sending.

## Module contracts

Each stage has an explicit input and output represented by TypeScript interfaces in `shared/contracts.ts` and JSON Schemas in `contracts/`. Arbitrary objects must not be passed between stages.

## Error model

Each stage may return a structured error. A run remains inspectable after failure and records which stage failed and why. Provider failures, inaccessible sources, weak evidence, and ambiguous identities are handled as outcomes, not silent success.

## Persistence boundary

A storage adapter exposes create, update, and get operations. Initial development may use a local implementation; Supabase can replace it without changing workflow contract or UI code.

## Edge-case policy

- No relevant research: return weak evidence and do not fabricate.
- Ambiguous company: include identity ambiguity and require human review.
- Outdated research: mark stale and down-weight or exclude it.
- Conflicting information: preserve both positions and source them.
- Inaccessible source: record the failure and retain any available evidence.
- AI unavailable: use a labelled deterministic fallback or stop with a provider error.
