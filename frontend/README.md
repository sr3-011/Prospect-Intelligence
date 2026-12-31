# Prospect Intelligence Frontend

Next.js frontend for the Zamp Prospect Intelligence prototype.

## Development

```powershell
npm install
npm run dev
```

Open `http://127.0.0.1:3000`.

## Validation

```powershell
npm run lint
npm run typecheck
npm run build
```

## Routes

- `/` — sample dashboard overview
- `/prospects/new` — local-only prospect input form
- `/history` — labelled sample execution history

This Milestone 1 frontend does not call n8n, generate AI research, or persist records.
