/**
 * Service worker: única parte que fala com a API do Gestor Beauty.
 * O token fica no chrome.storage.local da extensão e nunca passa pela página do WhatsApp.
 * Chamada feita daqui com host_permissions: sem CORS.
 */
'use strict';
importScripts('config.js');

const KEY = 'sgs_config';

function getConfig() {
  return new Promise((resolve) => {
    chrome.storage.local.get(KEY, (r) => {
      const c = r[KEY] || {};
      resolve({ url: (c.url || SGS_DEFAULT_URL).replace(/\/+$/, ''), token: c.token || '' });
    });
  });
}

/** Resposta sempre no formato { ok, status, data, error }. */
async function call(method, path, body, query) {
  const { url, token } = await getConfig();
  if (!token) return { ok: false, status: 0, error: 'NOT_CONFIGURED' };
  const qs = query ? '?' + new URLSearchParams(query).toString() : '';
  try {
    const res = await fetch(`${url}/public/whatsapp-ext/${path}${qs}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = typeof data.message === 'string' ? data.message : data.message?.message;
      return { ok: false, status: res.status, error: data.code || 'HTTP_' + res.status, message: msg || null, data };
    }
    return { ok: true, status: res.status, data };
  } catch (e) {
    return { ok: false, status: 0, error: 'NETWORK', message: 'Sem conexão com o Gestor Beauty.' };
  }
}

const ROUTES = {
  PING: () => call('GET', 'ping'),
  LOOKUP: (d) => {
    const q = {};
    for (const k of ['phone', 'name', 'dealId', 'leadId']) if (d && d[k]) q[k] = d[k];
    return call('GET', 'lookup', null, q);
  },
  CREATE_LEAD: (d) => call('POST', 'leads', d),
  UPDATE_DEAL: (d) => call('PATCH', `deals/${encodeURIComponent(d.dealId)}`, d.changes),
  UPDATE_PHONE: (d) => call('PATCH', `leads/${encodeURIComponent(d.leadId)}/phone`, { phone: d.phone }),
  LOG_INTERACTION: (d) => call('POST', 'interactions', d),
  COMPLETE_REMINDER: (d) => call('POST', `reminders/${encodeURIComponent(d.id)}/complete`),
  GET_CONFIG: async () => {
    const c = await getConfig();
    return { ok: true, data: { url: c.url, configured: !!c.token } };
  },
  OPEN_OPTIONS: async () => {
    chrome.runtime.openOptionsPage();
    return { ok: true };
  },
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // só aceita mensagens da própria extensão (content script, popup, opções)
  if (sender.id !== chrome.runtime.id) return false;
  const route = ROUTES[msg && msg.type];
  if (!route) return false;
  route(msg.data).then(sendResponse, () => sendResponse({ ok: false, error: 'INTERNAL' }));
  return true; // resposta assíncrona
});
