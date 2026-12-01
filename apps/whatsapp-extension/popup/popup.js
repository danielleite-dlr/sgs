'use strict';
const $ = (id) => document.getElementById(id);

function setStatus(kind, text) {
  $('dot').className = 'dot' + (kind ? ' ' + kind : '');
  $('statusText').textContent = text;
}

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function render(me, tabStatus) {
  const s = (tabStatus && tabStatus.stats) || { chats: 0, found: 0, logged: 0 };
  const c = tabStatus && tabStatus.contact;
  $('main').innerHTML = `
    <div class="card"><div class="ttl">Conectado como</div><div>${esc(me ? me.displayName : '—')}${me && !me.canWrite ? ' <span class="muted">(só leitura)</span>' : ''}</div></div>
    <div class="card"><div class="ttl">Nesta sessão</div><div class="stats">
      <div><div class="num">${s.chats}</div><div class="lbl">Conversas</div></div>
      <div><div class="num">${s.found}</div><div class="lbl">Leads achados</div></div>
      <div><div class="num">${s.logged}</div><div class="lbl">Registros</div></div>
    </div></div>
    <div class="card"><div class="ttl">Conversa aberta</div>${c ? `<div><b>${esc(c.name)}</b></div><div class="muted">${esc(c.phone || 'telefone não identificado')}</div>` : '<div class="muted">Nenhuma</div>'}</div>`;
}

async function init() {
  $('btnOptions').onclick = () => chrome.runtime.openOptionsPage();
  $('btnOpenWA').onclick = () => chrome.tabs.create({ url: 'https://web.whatsapp.com' });

  const ping = await chrome.runtime.sendMessage({ type: 'PING' });
  if (!ping || ping.error === 'NOT_CONFIGURED') {
    setStatus('', 'Não configurada');
    $('main').innerHTML = '<div class="card muted">Gere seu token em <b>Comercial › Extensão WhatsApp</b> no Gestor Beauty e cole em Configurações.</div>';
    return;
  }
  if (!ping.ok) {
    setStatus('', ping.status === 401 ? 'Token inválido ou revogado' : ping.message || 'Sem conexão com o Gestor Beauty');
    render(null, null);
    return;
  }
  const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  if (tabs.length === 0) {
    setStatus('warn', 'WhatsApp Web não está aberto');
    render(ping.data, null);
    return;
  }
  chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_STATUS' }, (res) => {
    if (chrome.runtime.lastError || !res) {
      setStatus('warn', 'Recarregue a aba do WhatsApp Web');
      render(ping.data, null);
      return;
    }
    setStatus('ok', 'Conectado ao WhatsApp Web');
    render(ping.data, res);
  });
}

init();
