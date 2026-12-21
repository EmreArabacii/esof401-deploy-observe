const express = require('express');
const client = require('prom-client');

// Student identity shows up in every log line (evidence for the report).
const STUDENT = process.env.STUDENT_ID || '20222022404';

// Structured JSON logger: one JSON object per line, easy for Loki to parse.
function log(level, msg, extra = {}) {
  if (process.env.NODE_ENV === 'test') return;
  console.log(JSON.stringify({ time: new Date().toISOString(), level, msg, student: STUDENT, ...extra }));
}

function createApp() {
  const app = express();
  app.use(express.json());

  // ---- Prometheus metrics ----
  const registry = new client.Registry();
  client.collectDefaultMetrics({ register: registry });
  const httpRequests = new client.Counter({
    name: 'http_requests_total', help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status'], registers: [registry]
  });
  const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds', help: 'HTTP request duration in seconds',
    labelNames: ['method', 'route'], buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5], registers: [registry]
  });

  app.use((req, res, next) => {
    const end = httpDuration.startTimer();
    res.on('finish', () => {
      const route = req.route ? req.route.path : 'unmatched';
      httpRequests.inc({ method: req.method, route, status: res.statusCode });
      end({ method: req.method, route });
      if (route !== '/metrics' && route !== '/health') {
        log(res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
          'request completed', { method: req.method, route, status: res.statusCode });
      }
    });
    next();
  });

  // ---- In-memory to-do store ----
  let todos = [];
  let nextId = 1;

  app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', registry.contentType);
    res.end(await registry.metrics());
  });

  app.get('/todos', (req, res) => res.json(todos));

  app.post('/todos', (req, res) => {
    const title = req.body && req.body.title;
    if (!title || typeof title !== 'string') {
      log('warn', 'invalid todo rejected', { reason: 'missing title' });
      return res.status(400).json({ error: 'title is required' });
    }
    const todo = { id: nextId++, title, done: false };
    todos.push(todo);
    log('info', 'todo created', { id: todo.id });
    res.status(201).json(todo);
  });

  app.delete('/todos/:id', (req, res) => {
    const id = Number(req.params.id);
    const before = todos.length;
    todos = todos.filter(t => t.id !== id);
    if (todos.length === before) {
      log('warn', 'todo not found', { id });
      return res.status(404).json({ error: 'not found' });
    }
    log('info', 'todo deleted', { id });
    res.status(204).end();
  });

  // Demo endpoints used to generate slow requests and errors for the dashboards.
  app.get('/slow', (req, res) => {
    const ms = 500 + Math.floor(Math.random() * 1500);
    setTimeout(() => res.json({ sleptMs: ms }), ms);
  });
  app.get('/error', (req, res) => {
    log('error', 'simulated failure', { endpoint: '/error' });
    res.status(500).json({ error: 'simulated failure' });
  });

  return app;
}

module.exports = { createApp, log };

