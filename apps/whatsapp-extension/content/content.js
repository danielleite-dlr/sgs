/**
 * Content script (world isolado): recebe a troca de chat do page/injected.js, busca no
 * Gestor Beauty pelo service worker e desenha o painel. O token nunca chega à página.
 */
(function () {
  'use strict';
  if (window.__sgsExtContent) return;
  window.__sgsExtContent = true;

  const F = SGSFormat;
  const PAGE = 'SGS_EXT_PAGE';
  const state = {
    contact: null, // { name, phone, jid }
    dealId: null,
    appUrl: SGS_DEFAULT_URL,
    seq: 0,
    stats: { chats: 0, found: 0, logged: 0 },
  };

  function send(type, data) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ ok: false, error: 'TIMEOUT', message: 'A extensão não respondeu.' }), 15000);
      try {
        chrome.runtime.sendMessage({ type, data }, (res) => {
          clearTimeout(timer);
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: 'EXTENSION', message: 'Extensão atualizada: recarregue o WhatsApp Web.' });
            return;
          }
          resolve(res || { ok: false, error: 'EMPTY' });
        });
      } catch (_) {
        clearTimeout(timer);
        resolve({ ok: false, error: 'EXTENSION', message: 'Extensão atualizada: recarregue o WhatsApp Web.' });
      }
    });
  }

  const errorText = (r) =>
    r.message ||
    (r.status === 401
      ? 'Token inválido ou revogado. Gere outro no Gestor Beauty.'
      : r.status === 403
        ? 'Seu acesso não permite usar o Comercial.'
        : 'Não foi possível falar com o Gestor Beauty.');

  const sidebar = SGSSidebar.create({
    reload: () => load(true),
    openOptions: () => send('OPEN_OPTIONS'),
    selectDeal: (id) => {
      state.dealId = id;
      load(true);
    },
    createLead: async (data) => {
      const r = await send('CREATE_LEAD', data);
      if (!r.ok) return sidebar.toast(errorText(r), false);
      sidebar.toast('Cadastrado no Comercial.');
      state.dealId = r.data.dealId;
      // o nome digitado pode diferir do contato: busca pelo lead criado
      await load(true, r.data.leadId);
    },
    updatePhone: async (leadId, phone) => {
      const r = await send('UPDATE_PHONE', { leadId, phone });
      if (!r.ok) return sidebar.toast(errorText(r), false);
      sidebar.toast('Telefone salvo.');
      load(true, leadId);
    },
    updateDeal: async (dealId, changes) => {
      const r = await send('UPDATE_DEAL', { dealId, changes });
      if (!r.ok) sidebar.toast(errorText(r), false);
      else sidebar.toast('Alterações salvas.');
      load(true);
    },
    logInteraction: async (data) => {
      const r = await send('LOG_INTERACTION', data);
      if (!r.ok) return sidebar.toast(errorText(r), false);
      state.stats.logged += 1;
      sidebar.toast('Registro salvo.');
      load(true);
    },
    completeReminder: async (id) => {
      const r = await send('COMPLETE_REMINDER', { id });
      if (!r.ok) sidebar.toast(errorText(r), false);
      else sidebar.toast('Lembrete resolvido.');
      load(true);
    },
  });

  let lastLeadId = null;

  async function load(keepDeal, leadId) {
    const c = state.contact;
    if (!c) return sidebar.showIdle();
    const mine = ++state.seq;
    if (!keepDeal) {
      state.dealId = null;
      lastLeadId = null;
      sidebar.showLoading(c.name);
    }
    const cfg = await send('GET_CONFIG');
    if (cfg.ok) state.appUrl = cfg.data.url;
    if (cfg.ok && !cfg.data.configured) return sidebar.showNotConfigured();
    const q = { phone: c.phone, name: c.name };
    if (state.dealId) q.dealId = state.dealId;
    const lid = leadId || (keepDeal ? lastLeadId : null);
    if (lid) q.leadId = lid;
    const r = await send('LOOKUP', q);
    if (mine !== state.seq) return; // trocou de conversa no meio
    if (!r.ok) {
      if (r.error === 'NOT_CONFIGURED') return sidebar.showNotConfigured();
      return sidebar.showError(c.name, errorText(r), r.status !== 401 && r.status !== 403);
    }
    if (!r.data.found) {
      lastLeadId = null;
      return sidebar.showNotFound(c, r.data);
    }
    lastLeadId = r.data.lead.id;
    state.dealId = r.data.deal ? r.data.deal.id : null;
    if (!keepDeal) state.stats.found += 1;
    sidebar.showFound(c, r.data, state.appUrl);
  }

  // ── mensagens do page/injected.js ──────────────────────────────────────────
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const msg = event.data;
    if (!msg || msg.source !== PAGE) return;
    if (msg.type === 'CHAT_CHANGED' && msg.data && typeof msg.data.name === 'string') {
      const name = msg.data.name.slice(0, 160);
      const phone = String(msg.data.phone || '').replace(/\D/g, '').slice(0, 15);
      const jid = String(msg.data.jid || '').slice(0, 80);
      const prev = state.contact;
      const sameChat = !!prev && (jid && prev.jid ? prev.jid === jid : prev.name === name);
      // mesmo chat: só recarrega se o telefone chegou depois
      if (sameChat && (prev.phone || !phone)) return;
      state.contact = { name, phone, jid };
      if (!sameChat) state.stats.chats += 1;
      load(false);
    } else if (msg.type === 'CHAT_GROUP') {
      state.contact = null;
      sidebar.showGroup();
    } else if (msg.type === 'CHAT_CLOSED') {
      state.contact = null;
      sidebar.showIdle();
    }
  });

  // ── popup pergunta o estado ────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (msg && msg.type === 'GET_STATUS') {
      sendResponse({ active: true, contact: state.contact, stats: state.stats });
    } else if (msg && msg.type === 'CONFIG_CHANGED') {
      load(false);
      sendResponse({ ok: true });
    }
    return false;
  });

  // ── mensagens selecionadas → registro de WhatsApp ─────────────────────────
  let floatBtn = null;
  let debounce = null;
  function selectedBoxes() {
    const main = document.querySelector('#main');
    return main ? main.querySelectorAll('input[type="checkbox"]:checked') : [];
  }
  function selectedText() {
    const lines = [];
    selectedBoxes().forEach((cb) => {
      let el = cb.parentElement;
      for (let i = 0; i < 20 && el; i += 1, el = el.parentElement) {
        const bubble = el.querySelector('[data-pre-plain-text]');
        if (bubble) {
          const line = F.selectionLine(bubble.getAttribute('data-pre-plain-text'), bubble.innerText);
          if (line) lines.push(line);
          return;
        }
      }
    });
    return lines.join('\n');
  }
  function refreshFloat() {
    const n = selectedBoxes().length;
    if (n > 0 && state.contact) {
      if (!floatBtn) {
        floatBtn = document.createElement('button');
        floatBtn.type = 'button';
        floatBtn.setAttribute(
          'style',
          'position:fixed;bottom:76px;left:50%;transform:translateX(-50%);z-index:2147482998;background:#7e22ce;color:#fff;border:0;border-radius:24px;padding:9px 20px;font:700 13px sans-serif;cursor:pointer;box-shadow:0 3px 14px rgba(0,0,0,.3)',
        );
        floatBtn.onclick = (e) => {
          e.stopPropagation();
          const text = selectedText();
          if (text) sidebar.prefillWhatsApp(text);
        };
        document.body.appendChild(floatBtn);
      }
      floatBtn.textContent = `↗ Registrar ${n} mensage${n > 1 ? 'ns' : 'm'} no Gestor Beauty`;
    } else if (floatBtn) {
      floatBtn.remove();
      floatBtn = null;
    }
  }
  new MutationObserver(() => {
    clearTimeout(debounce);
    debounce = setTimeout(refreshFloat, 300);
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-checked', 'checked'] });
  document.addEventListener('change', () => setTimeout(refreshFloat, 50), true);

  sidebar.showIdle();
})();
