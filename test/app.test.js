process.env.NODE_ENV = 'test';
const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../src/app');

test('API behaviour', async (t) => {
  const server = createApp().listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => server.close());

  await t.test('GET /health returns ok', async () => {
    const res = await fetch(`${base}/health`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual((await res.json()).status, 'ok');
  });

  await t.test('POST /todos creates and GET lists it', async () => {
    const created = await fetch(`${base}/todos`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'write report' })
    });
    assert.strictEqual(created.status, 201);
    const list = await (await fetch(`${base}/todos`)).json();
    assert.strictEqual(list.length, 1);
  });

  await t.test('POST /todos without title gives 400', async () => {
    const res = await fetch(`${base}/todos`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}'
    });
    assert.strictEqual(res.status, 400);
  });

  await t.test('GET /metrics exposes request counter', async () => {
    const text = await (await fetch(`${base}/metrics`)).text();
    assert.match(text, /http_requests_total/);
  });
});
