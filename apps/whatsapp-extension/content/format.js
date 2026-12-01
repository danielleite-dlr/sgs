/* Funções puras do painel (formatação e textos do registro). Testadas em test/format.test.js. */
// eslint-disable-next-line no-unused-vars
var SGSFormat = (function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function phoneDigits(raw) {
    return String(raw || '').replace(/\D/g, '');
  }

  function formatPhone(raw) {
    let d = phoneDigits(raw);
    if (d.startsWith('55') && (d.length === 12 || d.length === 13)) d = d.slice(2);
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return raw ? String(raw) : '';
  }

  function money(v) {
    if (v === null || v === undefined || v === '') return '—';
    const n = Number(v);
    if (Number.isNaN(n)) return '—';
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  /** Digitação estilo caixa: só dígitos, viram centavos ("12345" → "123.45"). */
  function centsInput(text) {
    const d = phoneDigits(text).replace(/^0+(?=\d)/, '');
    if (!d) return { display: '', value: '0.00' };
    const n = Number(d) / 100;
    return { display: money(n), value: n.toFixed(2) };
  }

  function finalAmount(packagePrice, discount) {
    if (packagePrice === null || packagePrice === undefined || packagePrice === '') return null;
    const v = Math.max(Number(packagePrice) - Number(discount || 0), 0);
    return v.toFixed(2);
  }

  function dateBR(iso) {
    if (!iso) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function sinceText(iso, now) {
    if (!iso) return '—';
    const days = Math.floor(((now || Date.now()) - new Date(iso).getTime()) / 86400000);
    if (days <= 0) return 'hoje';
    if (days === 1) return '1 dia';
    if (days < 30) return `${days} dias`;
    const months = Math.floor(days / 30);
    if (months < 12) return months === 1 ? '1 mês' : `${months} meses`;
    const years = Math.floor(months / 12);
    return years === 1 ? '1 ano' : `${years} anos`;
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    const a = parts[0][0] || '';
    const b = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (a + b).toUpperCase();
  }

  const TYPE_LABEL = {
    call: 'Ligação',
    whatsapp: 'WhatsApp',
    email: 'E-mail',
    meeting: 'Reunião',
    visit: 'Visita',
    other: 'Observação',
    system: 'Histórico',
  };
  const KIND_LABEL = { noiva: 'Noiva', debutante: 'Debutante' };

  const clip = (s) => String(s || '').trim().slice(0, 2000);

  /** Texto da ligação: atendeu com resumo, ou não atendeu. */
  function callNotes(answered, summary) {
    if (!answered) return 'Não atendeu.';
    const s = clip(summary);
    return s ? clip(`Atendeu: ${s}`) : 'Atendeu.';
  }

  /** Texto do WhatsApp: mensagem enviada e a resposta (ou a falta dela). */
  function whatsappNotes(sent, hasReply, reply) {
    let t = `Enviado: "${String(sent || '').trim()}"`;
    if (hasReply === true) t += `\nResposta: "${String(reply || '').trim()}"`;
    if (hasReply === false) t += '\nSem resposta.';
    return clip(t);
  }

  /** Linhas selecionadas no WhatsApp ("[10:32, 01/12/2026] Ana: ") → "Ana (10:32): texto". */
  function selectionLine(meta, text) {
    const m = /\[(\d{1,2}:\d{2})[^\]]*\]\s*(.+?):\s*$/.exec(meta || '');
    const t = String(text || '').trim();
    if (!t) return '';
    return m ? `${m[2].trim()} (${m[1]}): ${t}` : t;
  }

  /** Nome que o WhatsApp mostra quando o contato não tem nome: é o próprio número. */
  function nameIsPhone(name) {
    return /^\+?[\d\s\-().]{9,}$/.test(String(name || '').trim());
  }

  return {
    esc,
    phoneDigits,
    formatPhone,
    money,
    centsInput,
    finalAmount,
    dateBR,
    sinceText,
    initials,
    TYPE_LABEL,
    KIND_LABEL,
    callNotes,
    whatsappNotes,
    selectionLine,
    nameIsPhone,
  };
})();

if (typeof module !== 'undefined') module.exports = SGSFormat;
