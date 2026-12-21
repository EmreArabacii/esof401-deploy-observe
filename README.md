# ESOF401 Final – To-Do API: Package, Deploy and Observe

Student: Emre Berk Arabacı – 20222022404

A small Node.js to-do API. Docker packages it, GitHub Actions builds, tests and packages it, Prometheus and Grafana monitor it, and Loki (bonus) stores its logs.

## Run it

Needs Docker Desktop (Compose v2, and WSL 2 on Windows) and 8 GB RAM.

```powershell
git clone https://github.com/EmreArabacii/esof401-deploy-observe.git
cd esof401-deploy-observe
docker compose up --build -d
powershell -ExecutionPolicy Bypass -File .\traffic.ps1
```

| Service | URL |
|---|---|
| App | http://localhost:3000/health |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 (dashboard "ESOF401 To-Do App") |

Stop with `docker compose down`.

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/health` | status and uptime |
| GET, POST | `/todos` | list / create (`{"title": "..."}`, 400 if missing) |
| DELETE | `/todos/:id` | delete (404 if unknown) |
| GET | `/metrics` | Prometheus metrics |
| GET | `/slow`, `/error` | demo: slow answer, HTTP 500 |

Logs are JSON lines with `level` (info, warn, error) and the student ID:

```json
{"time":"2026-12-21T10:08:47.012Z","level":"error","msg":"simulated failure","student":"20222022404","endpoint":"/error"}
```

## How the pieces fit

- **Docker:** `Dockerfile` builds the app image; `docker-compose.yml` starts the app, Prometheus, Loki, Promtail and Grafana.
- **GitHub Actions:** `.github/workflows/ci.yml` runs build → test → package on every push. On `main` the image goes to GHCR. No secrets are stored; the login uses the built-in `GITHUB_TOKEN`.
- **Prometheus + Grafana:** Prometheus scrapes `/metrics` every 5 s (`prometheus/prometheus.yml`) and has two alert rules (`alerts.yml`). The Grafana dashboard (4 panels) and data sources are provisioned from `grafana/`.
- **Loki (bonus):** Promtail reads the app container's logs and turns `level` into a label. In Grafana → Explore → Loki try `{container="todo-app", level="error"}`.

## Tests

```bash
npm install
npm test
```

5 tests check `/health`, create and list, the 400 error and `/metrics`. The pipeline runs them on every push.

## Notes

- If PowerShell says running scripts is disabled, that is why the command above uses `-ExecutionPolicy Bypass` (it applies to this one run only). `traffic.ps1` sends normal requests, 404/400 warnings, `/error` failures and `/slow` calls. Call `/error` in a loop for about a minute to make the HighErrorRate alert fire.
- If Docker says the engine is not running on Windows, install WSL 2 (`wsl --install`), restart and start Docker Desktop again.
- `GRAFANA_ADMIN_PASSWORD` can be set to change the Grafana admin password.
- The full explanation of the configuration files, tool choices and evidence screenshots is in the project report.
