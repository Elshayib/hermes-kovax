// QA harness entry: loads the REAL generated desktop/plugin.js, registers it
// against the stub SDK context (REST → real local FastAPI backend, storage →
// localStorage), and mounts the registered page. No UI code is mocked.
import React from 'react';
import { createRoot } from 'react-dom/client';
import plugin from '../../../desktop/plugin.js';

const registered = [];
const requests = [];
const disposers = [];
const listeners = [];

const storage = {
  get(key, dflt) {
    try {
      const raw = localStorage.getItem('kovax.harness.' + key);
      return raw === null ? dflt : JSON.parse(raw);
    } catch (e) { return dflt; }
  },
  set(key, value) {
    try { localStorage.setItem('kovax.harness.' + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  },
  remove(key) {
    try { localStorage.removeItem('kovax.harness.' + key); } catch (e) { /* ignore */ }
  }
};

async function rest(path, opts) {
  const o = opts || {};
  const init = { method: o.method || 'GET', headers: { 'Content-Type': 'application/json' } };
  if (o.body !== undefined && o.body !== null && init.method !== 'GET') {
    init.body = JSON.stringify(o.body);
  }
  const res = await fetch('/api/plugins/kovax' + path, init);
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    if (data && typeof data === 'object') return { ok: false, error: data.error || ('HTTP ' + res.status), code: data.code };
    return { ok: false, error: 'HTTP ' + res.status };
  }
  return data;
}

const ctx = {
  register(c) { registered.push(c); },
  registerMany(list) { for (const c of list) registered.push(c); },
  onRequest(name, fn) { requests.push({ name, fn }); },
  onDispose(fn) { disposers.push(fn); },
  storage,
  rest,
  setTimeout(fn, ms) { const id = setTimeout(fn, ms); return () => clearTimeout(id); },
  setInterval(fn, ms) { const id = setInterval(fn, ms); return () => clearInterval(id); },
  addEventListener(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    listeners.push({ target, type, fn, opts });
    return () => target.removeEventListener(type, fn, opts);
  }
};

plugin.register(ctx);

const page = registered.find(c => c.id === 'page');
const root = createRoot(document.getElementById('root'));
if (page && typeof page.render === 'function') {
  root.render(page.render());
}

window.__KOVAX_HARNESS = {
  plugin,
  registered,
  requests: requests.map(r => r.name),
  dispose() { for (const fn of disposers) { try { fn(); } catch (e) { /* ignore */ } } }
};
