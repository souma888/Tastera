# Frontend Guide

**Reviewed:** 2026-12-13.

## Stack and deployment

The client uses React, TypeScript, and Vite. Canonical production frontend: [soumadip-tastera.vercel.app](https://soumadip-tastera.vercel.app). The API is hosted separately at [tastera.onrender.com](https://tastera.onrender.com); Vercel does not host the FastAPI service. Production browser calls use `/api/v1` on the frontend origin, and `frontend/vercel.json` rewrites that path to Render. The production API client deliberately ignores an absolute `VITE_API_BASE_URL` override so it cannot bypass this proxy.

## Current behavior

- **Discover:** catalog search across titles, creators, and genres; category and genre filters; popularity ordering; 50/100/150 item pages; paginated results, source/metadata freshness labels, and a small local demo catalog when the API is unavailable. Discover filters and search are kept in the URL.
- **Connection Explorer:** the featured Arrival adaptation and two other sourced examples work without API access. Catalog cards and recommendations open a detail view with cross-media pathways, exact creator pages, and genre exploration. Relationships state whether the basis is a matching creator credit, catalog genre, shared word in eligible editorial notes, or the user's own activity.
- **Taste Map:** uses the signed-in user's saved items and recommendation feedback, builds deduplicated genre links, and provides selection, pan/zoom, related catalog records, and an exact-tag genre lookup.
- **Account and Library:** sign-up/sign-in through the API; saved media, status, 1–5 personal rating, private note, and optional book/album progress persist per account. Library changes appear in an account-scoped recent activity timeline. Ratings contribute to that account's genre and movie co-save ranking; note text is not analyzed. The bearer token and a per-account Library snapshot are cached in `sessionStorage` for the current tab session. Temporary network/server failures preserve the session and cached Library and show a manual refresh option; a confirmed `401` clears the session and requests sign-in. The server remains the source of truth; account mutations are not automatically retried.
- **For You and Settings:** guest taste onboarding; personalized mixed batches; refresh; editable category proportions, popularity/novelty/familiarity weights, movie strategy, and saved/feedback explanations. Settings includes account export and deletion controls.
- **Community preview:** fictional sample explorers sit alongside opt-in, account-backed public profiles and following. Library activity remains private. Guests can find the preview under More.
- **Profile:** category and genre summaries, recent saves, and feedback counts.
- **Collections:** signed-in collections sync with the API and can be shared through revocable links that reflect edits. Guest collections are browser-local and their links share snapshots.
- **Guide, About, Contact:** in-app product walkthrough, feature/limitation summary, and developer contact links.

The connection explorer is a metadata-based discovery feature, not a personalized cross-media prediction model. It only shows setting/influence links when those fields become supported by reliable source data; current editorial-theme overlaps are explicitly marked interpretive.

## Local development

```powershell
cd frontend
npm ci
npm run dev
```

Start the backend separately using [the backend guide](backend.md). Vite proxies `/api/v1` to `http://127.0.0.1:8000`. Set `TASTERA_DEV_API_ORIGIN` before starting Vite to use another upstream. Backend secrets belong in the backend environment.

## Validation

```powershell
npm run build
npm run lint
npm run test:browser
```

The browser suite starts an isolated local API and covers the offline mobile example, search and Back, Library persistence after reload, and collection-link revocation. See the [frontend README](../frontend/README.md#browser-checks) for setup. Production-hosted behavior requires a separate smoke test.

## Main source areas

| Path | Responsibility |
|---|---|
| `frontend/src/App.tsx` | Top-level view selection and account recovery |
| `frontend/src/hooks/useDiscoverCatalog.ts` | Catalog requests, filters, and URL state |
| `frontend/src/hooks/useLibrary.ts` | Library state and write operations |
| `frontend/src/components/ConnectionExplorer.tsx` | Cross-media, creator, and genre catalog explorer |
| `frontend/src/components/TasteMap.tsx` | User activity map and related item browsing |
| `frontend/src/components/MediaCard.tsx` | Catalog and recommendation cards |
| `frontend/src/services/` | HTTP clients for catalog and user features |
| `frontend/src/data/media.ts` | Offline fallback content |
| `frontend/src/types/` | Frontend data types |

See [project status](PROJECT_STATUS.md) for current limitations and [roadmap](roadmap.md) for remaining work.
