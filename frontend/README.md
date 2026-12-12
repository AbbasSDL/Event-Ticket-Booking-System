# Eventide frontend

The frontend uses React, TypeScript, Vite, and Tailwind CSS. Start the [FastAPI backend](../README.md#start-the-backend), then run these commands from this directory:

```bash
npm ci
npm run dev
```

The default Vite proxy forwards requests for `/api` and `/media` to `http://127.0.0.1:8000`. See [frontend configuration](../README.md#start-the-frontend) and [browser checks](../README.md#quality-checks) for local overrides and the disposable test setup.
