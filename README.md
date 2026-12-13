# Tastera

[Open the live demo](https://soumadip-tastera.vercel.app/) · [Try the Arrival connection](https://soumadip-tastera.vercel.app/#arrival-adaptation) · [API reference](https://tastera.onrender.com/docs)

![Tastera Discover showing the film Arrival and its verified connection to Ted Chiang's short story](frontend/public/images/tastera-connection-preview.jpg)

Tastera is a cross-media discovery app. Start with a film, book, album, or other title you know, then follow its connections into another medium. Each connection shows what supports it, such as a sourced adaptation, a shared creator or genre, or an editorial theme. Discover also supports catalog and semantic search. For You ranks suggestions using taste preferences, genre matching, and movie co-saves where available.

## Quickstart

Use Python 3.12 and Node 22 (22.12 or later). The seed catalog works with SQLite and requires no provider keys.

**Terminal 1 · API**

```sh
cd backend
python -m venv .venv
```

Activate the environment using `source .venv/bin/activate` on macOS/Linux or `.\.venv\Scripts\Activate.ps1` in PowerShell. Then run:

```sh
python -m pip install -r requirements.txt
python -m alembic upgrade head
python -m app.seed_catalog
python -m uvicorn app.main:app --port 8000
```

**Terminal 2 · Web app**

```sh
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The development server proxies catalog requests to the local API. To enable account creation and sign-in, set a private `TASTERA_AUTH_SECRET` of at least 32 characters in the API terminal before starting it. See the [backend guide](backend/README.md) for deployment and provider configuration.

## How discovery works

- **Verified paths.** Arrival adapts Ted Chiang’s “Story of Your Life.” The demo includes the source and opens without a login or a catalog request.
- **Catalog and semantic search.** Keyword search scans catalog metadata, and semantic search uses vector similarity when the deployment has indexed embeddings. Inferred similarity is labeled separately from sourced relationships.
- **Personalization.** For You uses explainable recommendation baselines. The [MovieLens experiments](docs/experiments/02-baseline-recommenders.md) cover movie ranking only. On the exploratory split, popularity scored higher on NDCG@10 (0.0756 vs. 0.0485), while item-item collaborative filtering covered more of the catalog (16.88% vs. 1.01%).
- **Library and collections.** Signed-in readers can save titles and manage collections with revocable share links. Guest collections live in their browser and can be shared as static snapshots.

## Development

React, TypeScript, and Vite power the frontend. FastAPI, SQLAlchemy, and Alembic power the API. Production uses PostgreSQL with pgvector. See the [architecture](docs/architecture.md), [frontend guide](frontend/README.md), [project status](docs/PROJECT_STATUS.md), and [dataset register](docs/dataset-register.md).

CI runs the TypeScript build, ESLint, backend and research tests, and browser journeys. The API exposes `/health` for liveness and `/ready` for database and migration readiness.

## License and data

The code is available under the [MIT License](LICENSE). Catalog artwork and metadata are subject to their respective providers’ terms. The [dataset register](docs/dataset-register.md) covers attribution and reuse.
