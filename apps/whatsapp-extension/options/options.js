'use strict';
const $ = (id) => document.getElementById(id);
const KEY = 'sgs_config';

function alertMsg(kind, text) {
  const a = $('alert');
  a.hidden = false;
  a.className = 'alert ' + kind;
  a.textContent = text;
}

function read() {
  return {
    url: $('url').value.trim().replace(/\/+$/, '') || SGS_DEFAULT_URL,
    token: $('token').value.trim(),
  };
}

function validate(c) {
  if (!/^https:\/\/[^\s/]+$/.test(c.url) && !/^http:\/\/localhost(:\d+)?$/.test(c.url)) {
    return 'Endereço inválido: use https://';
  }
  if (!/^sgsx_[0-9a-f]{32}_[A-Za-z0-9_-]{43}$/.test(c.token)) return 'Token inválido: copie de novo do Gestor Beauty.';
  return null;
}

async function notifyTabs() {
  const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  for (const t of tabs) chrome.tabs.sendMessage(t.id, { type: 'CONFIG_CHANGED' }, () => void chrome.runtime.lastError);
}

async function test() {
  const c = read();
  const err = validate(c);
  if (err) return alertMsg('err', err);
  $('btnTest').disabled = true;
  $('btnTest').textContent = 'Testando…';
  try {
    const res = await fetch(`${c.url}/public/whatsapp-ext/ping`, { headers: { Authorization: `Bearer ${c.token}` } });
    const data = await res.json().catch(() => ({}));
    if (res.ok) alertMsg('ok', `Conectado como ${data.displayName}${data.canWrite ? '' : ' (só leitura)'}.`);
    else if (res.status === 401) alertMsg('err', 'Token inválido ou revogado. Gere outro no Gestor Beauty.');
    else if (res.status === 403) alertMsg('err', data.message || 'Seu acesso não inclui o Comercial.');
    else alertMsg('err', `Erro ${res.status} ao falar com o Gestor Beauty.`);
  } catch (_) {
    alertMsg('err', 'Sem conexão com o endereço informado.');
  } finally {
    $('btnTest').disabled = false;
    $('btnTest').textContent = 'Testar';
  }
}

async function save() {
  const c = read();
  const err = validate(c);
  if (err) return alertMsg('err', err);
  await chrome.storage.local.set({ [KEY]: c });
  await notifyTabs();
  alertMsg('ok', 'Salvo. O painel já aparece no WhatsApp Web.');
}

async function clear() {
  if (!confirm('Desconectar esta extensão do Gestor Beauty?')) return;
  await chrome.storage.local.remove(KEY);
  $('token').value = '';
  $('url').value = SGS_DEFAULT_URL;
  await notifyTabs();
  alertMsg('ok', 'Desconectada. Revogue o token no Gestor Beauty se não for mais usar.');
}

chrome.storage.local.get(KEY, (r) => {
  const c = r[KEY] || {};
  $('url').value = c.url || SGS_DEFAULT_URL;
  $('token').value = c.token || '';
});
$('btnTest').onclick = test;
$('btnSave').onclick = save;
$('btnClear').onclick = clear;
