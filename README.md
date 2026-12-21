# ESOF401 Final – To-Do API: Package, Deploy and Observe

[![CI](https://github.com/EmreArabacii/esof401-deploy-observe/actions/workflows/ci.yml/badge.svg)](https://github.com/EmreArabacii/esof401-deploy-observe/actions/workflows/ci.yml)

**Student:** Emre Berk Arabacı – 20222022404 · **Course:** ESOF401 Software Deployment and Maintenance

A small to-do REST API that is **packaged with Docker**, **built, tested and packaged by GitHub Actions**, **monitored with Prometheus + Grafana**, and whose **logs are collected by Grafana Loki** (bonus 4th tool). The whole system starts with one command.

## Table of contents

1. [Tech stack](#tech-stack)
2. [Architecture](#architecture)
3. [Why these tools](#why-these-tools)
4. [Project structure](#project-structure)
5. [Quick start (Docker Compose)](#quick-start-docker-compose)
6. [Running without Docker](#running-without-docker)
7. [API endpoints](#api-endpoints)
8. [Generating traffic](#generating-traffic)
9. [Tests](#tests)
10. [Monitoring with Prometheus and Grafana](#monitoring-with-prometheus-and-grafana)
11. [Logging with Loki (bonus)](#logging-with-loki-bonus)
12. [CI/CD with GitHub Actions](#cicd-with-github-actions)
13. [Environment variables](#environment-variables)
14. [Troubleshooting](#troubleshooting)
15. [AI assistance](#ai-assistance)

---

## Tech stack

| Area | Technology |
|---|---|
| Runtime | Node.js 20 |
| Web framework | Express 4 |
| Metrics | `prom-client`, Prometheus v2.53 |
| Dashboards | Grafana 11.1 |
| Logging | JSON logs on stdout, Promtail 2.9.8, Loki 2.9.8 |
| Tests | Node.js built-in test runner (`node --test`) |
| Containers | Docker (Alpine image, non-root user), Docker Compose |
| CI/CD | GitHub Actions, GitHub Container Registry (GHCR) |

## Architecture

```mermaid
flowchart TB
    subgraph CODE["Code flow (CI/CD)"]
        DEV[Developer] -->|git push| GH[GitHub repository]
        GH --> B[GitHub Actions: build]
        B --> T[test]
        T --> PK[package: Docker image]
        PK -->|main branch| REG[(GHCR)]
    end

    subgraph RUN["Runtime (Docker Compose)"]
        U[User / traffic.ps1] -->|HTTP :3000| A[To-Do API]
        P[Prometheus :9090] -->|GET /metrics every 5 s| A
        A -->|JSON logs on stdout| DK[Docker logs]
        PT[Promtail] -->|reads via Docker socket| DK
        PT -->|push| L[Loki :3100]
        G[Grafana :3001] -->|PromQL| P
        G -->|LogQL| L
    end

    GH -->|git clone + docker compose up --build| A
```

- **Code:** every push runs build → test → package in GitHub Actions; on `main` the image is pushed to GHCR.
- **Metrics (pull):** the app exposes `/metrics`; Prometheus scrapes it every 5 seconds, stores the data and evaluates the alert rules.
- **Logs (push):** the app writes one JSON line per event; Promtail finds the labelled container through the Docker socket, turns the `level` field into a label and pushes the lines to Loki.
- **Dashboard:** Grafana shows metrics and logs in one place. Data sources and the dashboard are provisioned from files, so nothing has to be clicked together by hand.

## Why these tools

| Phase | Chosen tool | Compared with |
|---|---|---|
| Packaging | **Docker + Compose** | Podman |
| Deployment (CI/CD) | **GitHub Actions** | Jenkins |
| Monitoring | **Prometheus + Grafana** | – |
| Logging (bonus) | **Grafana Loki** | ELK, Graylog |

- **Docker:** one image runs the same way on my laptop and on the CI runner, and Compose starts the app together with all monitoring tools.
- **GitHub Actions vs. Jenkins:** the code is already on GitHub, the pipeline is a YAML file in the same repository, it is free for public repositories and no server has to be installed or maintained. The built-in `GITHUB_TOKEN` is enough to push to GHCR, so no secret is stored.
- **Prometheus + Grafana:** Prometheus only needs a `/metrics` endpoint, PromQL makes rates and percentiles easy, and the same Grafana also shows the logs.
- **Loki vs. ELK:** Loki indexes only labels, so it needs far less RAM than Elasticsearch and runs comfortably on a normal laptop. Logs are searched in the Grafana that is already running.

## Project structure

```
.
├── src/
│   ├── app.js              # Express app: endpoints, JSON logger, Prometheus metrics
│   └── server.js           # starts the HTTP server
├── test/app.test.js        # automated tests
├── Dockerfile              # image of the application
├── docker-compose.yml      # app + Prometheus + Loki + Promtail + Grafana
├── .github/workflows/ci.yml
├── prometheus/
│   ├── prometheus.yml      # scrape configuration
│   └── alerts.yml          # alert rules
├── promtail/config.yml     # log collection and level label
├── grafana/
│   ├── provisioning/       # data sources + dashboard provider
│   └── dashboards/todo-app.json
├── traffic.ps1             # generates normal, slow and error traffic
└── docs/screenshots/       # evidence screenshots used in the report
```

## Quick start (Docker Compose)

Requirements: Docker Desktop with Docker Compose v2 (on Windows, Docker Desktop needs WSL 2) and at least 8 GB RAM.

```powershell
git clone https://github.com/EmreArabacii/esof401-deploy-observe.git
cd esof401-deploy-observe
docker compose up --build -d
./traffic.ps1
```

| Service | URL |
|---|---|
| App | http://localhost:3000/health |
| Prometheus | http://localhost:9090 (Status → Targets, Alerts) |
| Grafana | http://localhost:3001 – dashboard **"ESOF401 To-Do App"** (anonymous access is enabled for the demo) |
| Loki | http://localhost:3100/ready |

Stop everything with `docker compose down`.

## Running without Docker

```bash
npm install
npm start          # http://localhost:3000
```

## API endpoints

| Method | Path | Description | Status codes |
|---|---|---|---|
| GET | `/health` | health status and uptime | 200 |
| GET | `/todos` | list all to-dos | 200 |
| POST | `/todos` | create a to-do, body `{"title": "..."}` | 201, 400 |
| DELETE | `/todos/:id` | delete a to-do | 204, 404 |
| GET | `/metrics` | Prometheus metrics | 200 |
| GET | `/slow` | demo: answers after 0.5–2 s | 200 |
| GET | `/error` | demo: always returns an error and logs it | 500 |

Examples:

```bash
curl http://localhost:3000/health
curl -X POST http://localhost:3000/todos -H "Content-Type: application/json" -d '{"title":"write report"}'
curl http://localhost:3000/todos
curl -X DELETE http://localhost:3000/todos/1
```

Every log line is JSON with `time`, `level` (`info`, `warn`, `error`), `msg` and the `student` ID:

```json
{"time":"2026-12-21T10:08:47.012Z","level":"error","msg":"simulated failure","student":"20222022404","endpoint":"/error"}
```

## Generating traffic

```powershell
./traffic.ps1
```

The script sends 30 creates and lists (info), 5 calls to `/error` (HTTP 500, error logs), 5 deletes of an unknown id (404, warn logs), 5 invalid creates (400, warn logs) and 4 calls to `/slow`. For a longer run (for example to make the alert fire) call `/error` in a loop for about a minute.

## Tests

```bash
npm install
npm test
```

The 5 tests start the app on a random port and check `/health`, creating and listing a to-do, the 400 validation error and the `/metrics` output. They run in the CI pipeline on every push.

## Monitoring with Prometheus and Grafana

- The app exposes `http_requests_total{method,route,status}` (counter), `http_request_duration_seconds{method,route}` (histogram) and the default Node.js process metrics.
- `prometheus/prometheus.yml` scrapes `app:3000/metrics` every 5 seconds.
- `prometheus/alerts.yml` defines two alerts:
  - **HighErrorRate** – more than 0.1 responses per second with status 5xx for 30 s.
  - **AppDown** – the scrape target is down for 15 s.
- The Grafana dashboard has four panels: requests per second by status, p95 response time per route, total requests, and a log panel with warn/error lines from Loki.

Useful queries:

```promql
sum by (status) (rate(http_requests_total[1m]))
histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[1m])))
```

## Logging with Loki (bonus)

Promtail collects only containers that carry the label `logging=promtail` (set in `docker-compose.yml` for the app). Its `json` pipeline stage reads the `level` field and stores it as a Loki label.

In Grafana open **Explore → Loki** and try:

```logql
{container="todo-app"}
{container="todo-app", level="error"}
{container="todo-app"} |= "not found"
```

## CI/CD with GitHub Actions

`.github/workflows/ci.yml` runs on every push and pull request:

1. **Build** – checkout, set up Node.js 20, `npm install`
2. **Test** – `npm test` (the pipeline stops here if a test fails)
3. **Package** – build the Docker image; on `main` it is pushed to `ghcr.io/emrearabacii/esof401-deploy-observe:latest`

Pull requests only build the image, they do not push it. The registry login uses the built-in `GITHUB_TOKEN`, so no secret is stored in the repository.

## Environment variables

| Variable | Default | Used by | Meaning |
|---|---|---|---|
| `PORT` | `3000` | app | HTTP port |
| `STUDENT_ID` | `20222022404` | app, compose | written into every log line |
| `GRAFANA_ADMIN_PASSWORD` | local demo value | compose | Grafana admin password; set it to use your own |

## Troubleshooting

| Problem | Fix |
|---|---|
| Docker Desktop says the engine is not running | On Windows install WSL 2 (`wsl --install` in an administrator PowerShell), restart the computer and start Docker Desktop again. |
| `port is already allocated` | Another program uses 3000, 3001, 3100 or 9090. Stop it or change the left side of the port mapping in `docker-compose.yml`. |
| No logs in Loki | Wait about 10 seconds after starting, then run `./traffic.ps1` again. Check that `promtail` is running with `docker ps`. |
| Dashboard panels are empty | Set the time range to the last 5–15 minutes and make sure traffic was generated. |
| Prometheus target is DOWN | Check `docker compose logs app` and that the app container is running. |

## AI assistance

An AI assistant (Claude) helped to generate the initial code and configuration files and to draft the report. All files were reviewed and tested, and I can explain each configuration file.
