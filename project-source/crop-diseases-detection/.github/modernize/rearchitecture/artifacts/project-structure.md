# Project structure

Project type: full-stack application with a Vite React/TypeScript frontend and a Flask/Python inference API. The checkout is a single deployable application directory, not a workspace monorepo.

## Entry points

- `index.html` loads `src/main.tsx`.
- `src/main.tsx` mounts `src/App.tsx`.
- `src/App.tsx` defines browser routes for splash, home, dashboard, fields, farm mapping, drone operations, AI assistant, result, and about.
- `api_server.py` exposes Flask routes under `/api/*` for health, prediction, severity, explanation, classes, and chat.

## Layers

- Presentation: `src/pages`, `src/components`, `src/context`, `src/index.css`, and `src/App.css`.
- Client services: `src/services/*` for prediction orchestration, crop history, farms/fields, drone missions, weather, IndexedDB, and Gemini calls.
- API/inference: `api_server.py`, `vit_pipeline.py`, `severity_estimator.py`.
- Training/tooling: `prepare_dataset.py`, `train_vit.py`, `deploy_model.py`, and related documentation.
- Persistence: browser `localStorage` for app records and drone missions; browser IndexedDB for NoSQL scan documents. No MongoDB client or server persistence implementation was found.

## Functional areas

Crop scanning and result review; farms, fields, sectors, and map visualization; simulated drone missions; AI assistant; weather; multilingual navigation; model health and inference API.

## Configuration

`package.json` owns frontend build/test scripts, `vite.config.ts` owns Vite, `requirements.txt` owns Python dependencies, `docker-compose.yml` connects the frontend and Flask services, and environment variables configure API/model/Gemini behavior.
