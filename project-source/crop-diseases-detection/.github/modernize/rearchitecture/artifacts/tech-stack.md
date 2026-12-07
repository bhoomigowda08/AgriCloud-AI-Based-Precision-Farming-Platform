# Existing technology stack

- Frontend language/runtime: TypeScript, React 19, Vite 7 via `rolldown-vite`, React Router 7.
- UI: Tailwind CSS 4, custom CSS, Lucide React, Framer Motion, Leaflet and React Leaflet.
- Client ML/data libraries: TensorFlow.js, MobileNet, Turf, Axios.
- Backend: Python Flask 3+, Flask-CORS, Pillow, OpenCV, NumPy, TensorFlow 2.15.x, scikit-learn, pandas, matplotlib, seaborn, TensorFlow.js tooling.
- AI integration: Google Generative AI client on the frontend and a Gemini HTTP call in Flask, gated by `GEMINI_API_KEY`.
- Testing: Vitest/jsdom frontend tests and pytest backend tests.
- Deployment: separate frontend/backend Dockerfiles and Docker Compose.
- Runtime constraints: the ViT API expects a custom TensorFlow checkpoint under `models/vit`; the current environment does not have TensorFlow installed.
- Persistence libraries: browser APIs only. `noSqlStorageService.ts` uses IndexedDB; crop history, farms/fields, edge stats, offline mode, and missions use localStorage. No MongoDB dependency or active MongoDB connection was found.
