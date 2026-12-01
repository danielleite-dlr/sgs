/**
 * Roda no contexto da PÁGINA (world MAIN), junto com lib/wa-js.js (WPPConnect, window.WPP).
 * Só descobre o chat aberto (nome + telefone real) e avisa o content script por postMessage.
 * Não tem acesso ao token nem à API: isso fica no service worker da extensão.
 */
(function () {
  'use strict';
  if (window.__sgsExtInjected) return;
  window.__sgsExtInjected = true;

  const SOURCE = 'SGS_EXT_PAGE';
  const emit = (type, data) => window.postMessage({ source: SOURCE, type, data }, window.location.origin);

  function digitsFromName(name) {
    const s = String(name || '').trim();
    // contato não salvo: o WhatsApp mostra o número como nome ("+55 11 91499-6676")
    if (!/^\+?[\d\s\-().]{9,}$/.test(s)) return '';
    const d = s.replace(/\D/g, '');
    return d.length >= 10 ? d : '';
  }

  function storeLookup(jid) {
    try {
      const W = window.WPP && window.WPP.whatsapp;
      if (!W) return '';
      const lid = W.LidUtils || (W.functions && W.functions.LidUtils);
      if (lid && lid.getPhoneForLid) {
        const p = lid.getPhoneForLid(jid);
        if (p) return typeof p === 'string' ? p : p.user || p._serialized || '';
      }
      const store = W.ContactCollection || W.ContactStore || W.Contact;
      if (store && store.get) {
        const c = store.get(jid);
        if (c && c.phoneNumber && c.phoneNumber.user) return c.phoneNumber.user;
        if (c && c.lidOrigin && c.lidOrigin.user) return c.lidOrigin.user;
        if (c && c.pnForLid && c.pnForLid.user) return c.pnForLid.user;
      }
    } catch (_) {
      /* API interna do WhatsApp mudou: segue sem telefone */
    }
    return '';
  }

  /** Telefone real: JID @c.us traz o número; @lid (privacidade) exige procurar no Store. */
  function realPhone(chat, contact) {
    const id = (chat && chat.id && chat.id._serialized) || '';
    const isLid = id.endsWith('@lid');
    const user = chat && chat.id && chat.id.user;
    if (!isLid && user && /^\d{8,15}$/.test(user)) return user;
    const cc = chat && chat.contact;
    const cands = [
      contact && contact.phoneNumber && contact.phoneNumber.user,
      contact && typeof contact.phoneNumber === 'string' ? contact.phoneNumber : '',
      contact && contact.lidOrigin && contact.lidOrigin.user,
      contact && contact.pnForLid && contact.pnForLid.user,
      cc && cc.phoneNumber && cc.phoneNumber.user,
      cc && cc.id && cc.id.user && !String(cc.id._serialized || '').endsWith('@lid') ? cc.id.user : '',
      storeLookup(id),
    ];
    for (const c of cands) {
      const d = String(c || '').replace(/\D/g, '');
      if (d.length >= 10 && d.length <= 15) return d;
    }
    const names = [
      contact && contact.name,
      contact && contact.pushname,
      contact && contact.formattedName,
      cc && cc.name,
      chat && chat.name,
    ];
    for (const n of names) {
      const d = digitsFromName(n);
      if (d) return d;
    }
    return '';
  }

  function headerName() {
    const sels = [
      '#main header span[dir="auto"][title]',
      'header[data-testid="conversation-header"] span[dir="auto"]',
      '#main header span[dir="auto"]',
    ];
    for (const sel of sels) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const t = (el.getAttribute('title') || el.textContent || '').trim();
      const low = t.toLowerCase();
      if (t.length < 2 || low.includes('clique para mostrar') || low.includes('click to show') || low === 'whatsapp') continue;
      return t.replace(/\s*\(\d+\)\s*$/, '').trim();
    }
    return '';
  }

  const individual = (id) => !!id && !id.endsWith('@g.us') && !id.endsWith('@broadcast') && !id.endsWith('@newsletter');

  let lastKey = '';
  async function poll() {
    try {
      let chat = null;
      try {
        chat = window.WPP && window.WPP.chat && window.WPP.chat.getActiveChat && window.WPP.chat.getActiveChat();
      } catch (_) {
        chat = null;
      }
      const hName = headerName();
      if (!chat && !hName) {
        if (lastKey !== '') {
          lastKey = '';
          emit('CHAT_CLOSED', null);
        }
        return;
      }
      const jid = (chat && chat.id && chat.id._serialized) || '';
      if (jid && !individual(jid)) {
        if (lastKey !== 'group') {
          lastKey = 'group';
          emit('CHAT_GROUP', null);
        }
        return;
      }
      let contact = null;
      if (chat) {
        try {
          contact = await window.WPP.contact.get(chat.id);
        } catch (_) {
          contact = null;
        }
      }
      const name =
        (contact && (contact.name || contact.pushname || contact.formattedName)) ||
        (chat && ((chat.contact && chat.contact.name) || chat.name)) ||
        hName;
      if (!name) return;
      const phone = realPhone(chat || {}, contact);
      const key = jid + '|' + name + '|' + phone;
      if (key === lastKey) return;
      lastKey = key;
      emit('CHAT_CHANGED', { name, phone, jid });
    } catch (_) {
      /* nunca quebra a página do WhatsApp */
    }
  }

  function bind() {
    const WPP = window.WPP;
    const on = (ev) => {
      try {
        WPP.on(ev, () => poll());
      } catch (_) {
        /* evento não existe nesta versão */
      }
    };
    on('chat.active_chat');
    on('chat.change_active');
    poll();
    document.addEventListener(
      'click',
      (e) => {
        const side = document.querySelector('#pane-side');
        if (side && side.contains(e.target)) {
          setTimeout(poll, 250);
          setTimeout(poll, 800);
        }
      },
      true,
    );
    setInterval(poll, 1500); // rede de segurança leve
    emit('READY', { wpp: true });
  }

  /** Sem WPP (WhatsApp mudou por dentro): ao menos o nome pelo título/cabeçalho, sem telefone. */
  function fallback() {
    setInterval(() => {
      const t = document.title || '';
      const fromTitle = t.includes(' | WhatsApp') ? t.replace(/^\(\d+\)\s*/, '').split(' | WhatsApp')[0].trim() : '';
      const name = headerName() || fromTitle;
      if (!name) return;
      const key = 'fb|' + name;
      if (key === lastKey) return;
      lastKey = key;
      emit('CHAT_CHANGED', { name, phone: digitsFromName(name), jid: '' });
    }, 1500);
    emit('READY', { wpp: false });
  }

  let bound = false;
  let tries = 0;
  function wait() {
    if (bound) return;
    const WPP = window.WPP;
    if (WPP && WPP.isReady) {
      bound = true;
      bind();
      return;
    }
    if (WPP && typeof WPP.on === 'function' && tries === 0) {
      try {
        WPP.on('conn.main_ready', () => {
          if (!bound) {
            bound = true;
            bind();
          }
        });
      } catch (_) {
        /* segue no polling */
      }
    }
    tries += 1;
    if (tries < 100) setTimeout(wait, 300); // ~30 s
    else if (!bound) {
      bound = true;
      fallback();
    }
  }
  wait();
})();
