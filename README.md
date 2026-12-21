# ESOF401 Final – To-Do API: Package, Deploy and Observe

Student: Emre Berk Arabacı – 20222022404

A small Node.js (Express) to-do API that is packaged with **Docker**, built/tested/packaged by **GitHub Actions**, monitored with **Prometheus + Grafana**, and (bonus) its logs are collected by **Grafana Loki** (via Promtail).

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | health status |
| GET / POST | `/todos` | list / create a to-do |
| DELETE | `/todos/:id` | delete a to-do (404 if missing) |
| GET | `/metrics` | Prometheus metrics |
| GET | `/slow`, `/error` | demo endpoints: slow response, HTTP 500 |

Logs are JSON, one line per event, with `level` (info/warn/error) and the student ID.

## Run everything

Requirements: Docker Desktop (Docker Compose v2).

```powershell
docker compose up --build -d
./traffic.ps1        # generates normal requests, errors and slow requests
```

| Service | URL |
|---|---|
| App | http://localhost:3000/health |
| Prometheus | http://localhost:9090 (Status → Targets, Alerts) |
| Grafana | http://localhost:3001 (anonymous access is on for the demo; admin password can be set with the `GRAFANA_ADMIN_PASSWORD` environment variable, default is a local-only demo value; dashboard "ESOF401 To-Do App") |

Loki logs: Grafana → Explore → Loki → `{container="todo-app"}` or `{container="todo-app", level="error"}`.

Stop: `docker compose down`

## Tests

```bash
npm install
npm test
```

## CI/CD

`.github/workflows/ci.yml` runs on every push/PR: **build** (npm install) → **test** (`npm test`) → **package** (Docker image build; pushed to GitHub Container Registry on `main`).

No secrets are stored in the repository; the registry login uses the built-in `GITHUB_TOKEN`.
