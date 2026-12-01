/**
 * Painel lateral do Gestor Beauty no WhatsApp Web (Shadow DOM, world isolado da extensão).
 * Só desenha e coleta o que a pessoa digitou; quem fala com a API é o content.js (via service worker).
 */
// eslint-disable-next-line no-unused-vars
var SGSSidebar = (function () {
  'use strict';
  const F = SGSFormat;
  const esc = F.esc;
  const WIDTH = 340;

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    #panel {
      position: fixed; top: 0; right: -${WIDTH + 12}px; width: ${WIDTH}px; height: 100vh;
      background: #f7f6f3; color: #1c1917; z-index: 2147483000;
      display: flex; flex-direction: column; box-shadow: -4px 0 20px rgba(0,0,0,.16);
      font: 13px/1.4 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      transition: right .25s ease;
    }
    #panel.open { right: 0; }
    #tab {
      position: fixed; top: 50%; right: 0; transform: translateY(-50%); z-index: 2147482999;
      background: #7e22ce; color: #fff; border: 0; border-radius: 10px 0 0 10px;
      padding: 10px 6px; cursor: pointer; font: 600 11px/1 sans-serif; writing-mode: vertical-rl;
      box-shadow: -2px 2px 10px rgba(0,0,0,.2);
    }
    #tab[hidden] { display: none; }
    button { font: inherit; cursor: pointer; }
    button:disabled { opacity: .55; cursor: default; }
    input, select, textarea {
      font: inherit; color: inherit; width: 100%; padding: 7px 9px; border: 1px solid #d6d3d1;
      border-radius: 8px; background: #fff; outline: none;
    }
    input:focus, select:focus, textarea:focus { border-color: #a855f7; box-shadow: 0 0 0 2px #f3e8ff; }
    textarea { resize: vertical; min-height: 54px; }
    .hd { background: linear-gradient(135deg, #6b21a8, #9333ea); color: #fff; padding: 12px; flex-shrink: 0; }
    .hd-top { display: flex; gap: 10px; align-items: flex-start; }
    .av { width: 38px; height: 38px; border-radius: 50%; background: rgba(255,255,255,.2);
      display: flex; align-items: center; justify-content: center; font-weight: 700; flex-shrink: 0; }
    .hd-info { flex: 1; min-width: 0; }
    .nm { font-size: 15px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lk { color: #f3e8ff; font-size: 11px; text-decoration: none; }
    .lk:hover { text-decoration: underline; }
    .ic { background: rgba(255,255,255,.16); color: #fff; border: 0; width: 28px; height: 28px;
      border-radius: 8px; font-size: 14px; flex-shrink: 0; }
    .ic:hover { background: rgba(255,255,255,.28); }
    .ic.spin { animation: rot .8s linear infinite; }
    @keyframes rot { to { transform: rotate(360deg); } }
    .hd-row { display: flex; gap: 6px; margin-top: 10px; align-items: center; }
    .hd input, .hd select { background: rgba(255,255,255,.14); border-color: rgba(255,255,255,.25); color: #fff; }
    .hd select option { color: #1c1917; }
    .hd input::placeholder { color: rgba(255,255,255,.6); }
    .note { margin: 8px 10px 0; padding: 8px 10px; border-radius: 8px; font-size: 12px;
      background: #fef3c7; color: #78350f; }
    .body { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 10px; }
    .card { background: #fff; border: 1px solid #e7e5e4; border-radius: 12px; padding: 10px; }
    .ttl { font-size: 11px; font-weight: 700; color: #78716c; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 8px;
      display: flex; justify-content: space-between; align-items: center; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .full { grid-column: 1 / -1; }
    .lbl { font-size: 11px; color: #78716c; margin-bottom: 3px; }
    .val { font-weight: 600; }
    .big { font-size: 16px; font-weight: 700; color: #6b21a8; }
    .badge { display: inline-block; padding: 1px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; }
    .b-late { background: #fee2e2; color: #b91c1c; }
    .b-today { background: #fef3c7; color: #92400e; }
    .b-auto { background: #f3e8ff; color: #6b21a8; }
    .rem { display: flex; gap: 6px; align-items: center; padding: 6px 0; border-top: 1px solid #f5f5f4; }
    .rem:first-of-type { border-top: 0; }
    .rem-t { flex: 1; min-width: 0; font-size: 12px; }
    .btn { border: 0; border-radius: 8px; padding: 8px 10px; font-weight: 600; }
    .btn-p { background: #7e22ce; color: #fff; }
    .btn-p:hover:not(:disabled) { background: #6b21a8; }
    .btn-s { background: #f5f5f4; color: #44403c; border: 1px solid #e7e5e4; }
    .btn-s:hover:not(:disabled) { background: #e7e5e4; }
    .btn-g { background: #16a34a; color: #fff; }
    .btn-r { background: #dc2626; color: #fff; }
    .btn-sm { padding: 4px 8px; font-size: 11px; }
    .w100 { width: 100%; }
    .row { display: flex; gap: 6px; }
    .row > * { flex: 1; }
    .tl { position: relative; padding-left: 14px; }
    .tl::before { content: ''; position: absolute; left: 4px; top: 4px; bottom: 4px; width: 2px; background: #e7e5e4; }
    .ti { position: relative; padding: 0 0 10px; }
    .ti::before { content: ''; position: absolute; left: -14px; top: 4px; width: 10px; height: 10px; border-radius: 50%;
      background: #a855f7; border: 2px solid #fff; }
    .ti.sys::before { background: #d6d3d1; }
    .ti-m { font-size: 11px; color: #78716c; }
    .ti-n { white-space: pre-wrap; word-break: break-word; }
    .ti.sys .ti-n { color: #78716c; }
    .ft { flex-shrink: 0; background: #fff; border-top: 1px solid #e7e5e4; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
    .qa { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .qa .btn.on { background: #f3e8ff; color: #6b21a8; border-color: #d8b4fe; }
    .xp { display: flex; flex-direction: column; gap: 6px; background: #faf5ff; border: 1px solid #ede9fe; border-radius: 10px; padding: 8px; }
    .xp[hidden] { display: none; }
    .q { font-size: 12px; font-weight: 600; color: #57534e; }
    .send { display: flex; gap: 6px; }
    .send input { flex: 1; }
    .send button { flex: 0 0 auto; }
    .state { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
      padding: 24px; gap: 8px; color: #57534e; }
    .state h3 { margin: 0; font-size: 15px; color: #1c1917; }
    .state .ico { font-size: 30px; }
    .state form { width: 100%; text-align: left; display: flex; flex-direction: column; gap: 8px; margin-top: 6px; }
    .spinner { width: 28px; height: 28px; border: 3px solid #e9d5ff; border-top-color: #7e22ce; border-radius: 50%; animation: rot .8s linear infinite; }
    .toast { position: fixed; bottom: 16px; right: ${WIDTH / 2}px; transform: translateX(50%); z-index: 2147483001;
      padding: 8px 14px; border-radius: 8px; color: #fff; font: 600 12px sans-serif; box-shadow: 0 4px 12px rgba(0,0,0,.2); }
    .toast.ok { background: #16a34a; } .toast.err { background: #dc2626; }
    .muted { color: #78716c; font-size: 12px; }
    .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; vertical-align: middle; }
  `;

  /** opts.shadowMode só existe para o teste (closed protege o painel dos scripts da página). */
  function create(actions, opts) {
    const host = document.createElement('div');
    host.id = 'sgs-ext-host';
    const root = host.attachShadow({ mode: (opts && opts.shadowMode) || 'closed' });
    root.innerHTML = `<style>${CSS}</style>
      <button id="tab" hidden title="Abrir o painel do Gestor Beauty">Gestor Beauty</button>
      <div id="panel" role="complementary" aria-label="Gestor Beauty"></div>`;
    document.body.appendChild(host);
    const panel = root.getElementById('panel');
    const tab = root.getElementById('tab');
    const $ = (id) => root.getElementById(id);

    let isOpen = false;
    let userClosed = false;
    let view = null; // dados do contato exibido (found)
    let ui = {}; // estado dos formulários do rodapé

    function layout(open) {
      const app = document.getElementById('app');
      if (!app) return;
      const w = open ? `calc(100vw - ${WIDTH}px)` : '';
      app.style.transition = 'max-width .25s ease, width .25s ease';
      app.style.width = w;
      app.style.maxWidth = w;
      app.style.overflowX = open ? 'hidden' : '';
    }
    function open(force) {
      if (userClosed && !force) {
        tab.hidden = false;
        return;
      }
      userClosed = false;
      if (!isOpen) {
        isOpen = true;
        panel.classList.add('open');
        layout(true);
      }
      tab.hidden = true;
    }
    function close() {
      isOpen = false;
      userClosed = true;
      panel.classList.remove('open');
      layout(false);
      tab.hidden = false;
    }
    tab.onclick = () => open(true);

    function toast(msg, ok) {
      const prev = root.querySelector('.toast');
      if (prev) prev.remove();
      const t = document.createElement('div');
      t.className = `toast ${ok === false ? 'err' : 'ok'}`;
      t.textContent = msg;
      root.appendChild(t);
      setTimeout(() => t.remove(), 3500);
    }

    function header(name, sub, linkHtml) {
      return `<div class="hd"><div class="hd-top">
          <div class="av">${esc(F.initials(name))}</div>
          <div class="hd-info"><div class="nm" title="${esc(name)}">${esc(name)}</div>
            ${sub ? `<div class="lk" style="opacity:.8">${esc(sub)}</div>` : ''}${linkHtml || ''}</div>
          <button class="ic" id="reload" title="Recarregar" aria-label="Recarregar">↻</button>
          <button class="ic" id="close" title="Fechar" aria-label="Fechar">✕</button>
        </div>`;
    }
    function wireHeader() {
      const r = $('reload');
      if (r)
        r.onclick = () => {
          r.classList.add('spin');
          actions.reload();
        };
      const c = $('close');
      if (c) c.onclick = close;
    }

    function stateScreen(inner, name) {
      panel.innerHTML = `${name ? header(name) + '</div>' : ''}<div class="state">${inner}</div>`;
      wireHeader();
    }

    function showIdle() {
      view = null;
      stateScreen(`<div class="ico">💬</div><h3>Gestor Beauty</h3><div>Abra uma conversa para ver o lead e o negócio.</div>`);
    }
    function showGroup() {
      view = null;
      stateScreen(`<div class="ico">👥</div><h3>Conversa em grupo</h3><div>O painel funciona em conversas individuais.</div>`);
    }
    function showLoading(name) {
      stateScreen(`<div class="spinner"></div><div>Buscando no Gestor Beauty…</div>`, name);
      open();
    }
    function showNotConfigured() {
      view = null;
      stateScreen(
        `<div class="ico">🔑</div><h3>Conecte a extensão</h3>
         <div>Gere seu token em Comercial › Extensão WhatsApp no Gestor Beauty e cole nas opções.</div>
         <button class="btn btn-p" id="opts">Abrir opções</button>`,
      );
      $('opts').onclick = actions.openOptions;
      open();
    }
    function showError(name, message, canRetry) {
      stateScreen(
        `<div class="ico">⚠️</div><h3>Não deu para carregar</h3><div>${esc(message)}</div>
         ${canRetry ? '<button class="btn btn-s" id="retry">Tentar de novo</button>' : '<button class="btn btn-p" id="opts">Abrir opções</button>'}`,
        name,
      );
      if ($('retry')) $('retry').onclick = actions.reload;
      if ($('opts')) $('opts').onclick = actions.openOptions;
      open();
    }

    /** Contato sem lead visível: formulário de cadastro (lead + negócio). */
    function showNotFound(contact, res) {
      view = null;
      const canWrite = res.me && res.me.canWrite;
      const nameValue = F.nameIsPhone(contact.name) ? '' : contact.name;
      stateScreen(
        `<div class="ico">🔍</div><h3>Não está no Comercial</h3>
         ${res.client ? `<div class="muted">Cliente do salão com este telefone: <b>${esc(res.client.fullName)}</b>. O lead já nasce ligado a ela.</div>` : ''}
         ${
           canWrite
             ? `<form id="nf">
            <label><div class="lbl">Nome</div><input id="nf-name" maxlength="120" value="${esc(nameValue)}" placeholder="Nome da cliente" required></label>
            <label><div class="lbl">Telefone</div><input id="nf-phone" maxlength="30" value="${esc(F.formatPhone(contact.phone))}" placeholder="(11) 99999-9999"></label>
            <div class="row">
              <label><div class="lbl">Tipo</div><select id="nf-kind"><option value="noiva">Noiva</option><option value="debutante">Debutante</option></select></label>
              <label><div class="lbl">Data do evento</div><input id="nf-date" type="date"></label>
            </div>
            <button class="btn btn-p" id="nf-save" type="submit">+ Cadastrar no Comercial</button>
          </form>`
             : '<div class="muted">Seu acesso é só de leitura.</div>'
         }`,
        contact.name,
      );
      const form = $('nf');
      if (form)
        form.onsubmit = (e) => {
          e.preventDefault();
          const fullName = $('nf-name').value.trim();
          if (fullName.length < 2) {
            $('nf-name').focus();
            toast('Informe o nome.', false);
            return;
          }
          $('nf-save').disabled = true;
          $('nf-save').textContent = 'Cadastrando…';
          actions.createLead({
            fullName,
            phone: $('nf-phone').value.trim(),
            kind: $('nf-kind').value,
            eventDate: $('nf-date').value || null,
          }).finally(() => {
            const b = $('nf-save');
            if (b) {
              b.disabled = false;
              b.textContent = '+ Cadastrar no Comercial';
            }
          });
        };
      open();
    }

    function remindersCard(rs, canWrite) {
      if (!rs || rs.length === 0) return '';
      const items = rs
        .map(
          (r) => `<div class="rem">
          <div class="rem-t">${esc(r.title)} ${r.source === 'auto' ? '<span class="badge b-auto">follow-up</span>' : ''}</div>
          <span class="badge ${r.overdue ? 'b-late' : 'b-today'}">${r.overdue ? 'Atrasado' : 'Hoje'}</span>
          ${canWrite ? `<button class="btn btn-s btn-sm" data-rem="${esc(r.id)}">Resolver</button>` : ''}
        </div>`,
        )
        .join('');
      return `<div class="card"><div class="ttl">🔔 Pendências</div>${items}</div>`;
    }

    function dealCard(d, res) {
      if (!d) {
        const closed = res.closedDeals ? ` (${res.closedDeals} fechado${res.closedDeals > 1 ? 's' : ''})` : '';
        return `<div class="card"><div class="ttl">Negócio</div><div class="muted">Sem negócio aberto${closed}. Abra a ficha no Gestor Beauty para criar um.</div></div>`;
      }
      const canWrite = res.me.canWrite;
      const dis = canWrite ? '' : 'disabled';
      const pkgOpts = res.packages
        .map((p) => `<option value="${esc(p.id)}" data-price="${esc(p.price)}" ${d.package && d.package.id === p.id ? 'selected' : ''}>${esc(p.name)} — ${esc(F.money(p.price))}</option>`)
        .join('');
      const orphanPkg =
        d.package && !res.packages.some((p) => p.id === d.package.id)
          ? `<option value="${esc(d.package.id)}" data-price="${esc(d.packagePrice || '')}" selected>${esc(d.packageName || d.package.name)}</option>`
          : '';
      const assignee = res.me.scopeAll
        ? `<select id="d-assignee" ${dis}><option value="">Sem responsável</option>${res.assignees
            .map((m) => `<option value="${esc(m.id)}" ${d.assignee && d.assignee.id === m.id ? 'selected' : ''}>${esc(m.displayName)}</option>`)
            .join('')}</select>`
        : `<div class="val">${esc(d.assignee ? d.assignee.displayName : '—')}</div>`;
      return `<div class="card">
        <div class="ttl"><span>${esc(F.KIND_LABEL[d.kind] || d.kind)}${d.beneficiaryName ? ' · ' + esc(d.beneficiaryName) : ''}</span>
          ${d.overdue ? '<span class="badge b-late">Prazo estourado</span>' : ''}</div>
        <div class="grid">
          <label><div class="lbl">📅 Data do evento</div><input id="d-date" type="date" value="${esc(d.eventDate || '')}" ${dis}></label>
          <div><div class="lbl">👤 Responsável</div>${assignee}</div>
          <label class="full"><div class="lbl">🏷 Pacote</div><select id="d-pkg" ${dis}><option value="" data-price="">Sem pacote</option>${orphanPkg}${pkgOpts}</select></label>
          <label><div class="lbl">Desconto</div><input id="d-disc" inputmode="numeric" value="${esc(Number(d.discountAmount) > 0 ? F.money(d.discountAmount) : '')}" placeholder="R$ 0,00" ${dis}></label>
          <div><div class="lbl">⏱ Na etapa há</div><div class="val">${esc(F.sinceText(d.stageEnteredAt))}</div></div>
          <div class="full"><div class="lbl">Valor final</div><div class="big" id="d-final">${esc(F.money(d.finalAmount))}</div></div>
        </div>
        ${canWrite ? '<button class="btn btn-p w100" id="d-save" style="margin-top:10px" disabled>✓ Salvar alterações</button>' : ''}
      </div>`;
    }

    function historyCard(items) {
      const body =
        items.length === 0
          ? '<div class="muted">Nenhum registro ainda.</div>'
          : `<div class="tl">${items
              .map(
                (i) => `<div class="ti ${i.type === 'system' ? 'sys' : ''}">
              <div class="ti-m">${esc(F.TYPE_LABEL[i.type] || i.type)} · ${esc(F.dateBR(i.occurredAt))}${i.author ? ' · ' + esc(i.author) : ''}</div>
              <div class="ti-n">${esc(i.notes || '—')}</div></div>`,
              )
              .join('')}</div>`;
      return `<div class="card"><div class="ttl">💬 Histórico</div>${body}</div>`;
    }

    function footer() {
      return `<div class="ft">
        <div class="qa">
          <button class="btn btn-s" id="qa-call">📞 Registrar Ligação</button>
          <button class="btn btn-s" id="qa-wa">💬 Registrar WhatsApp</button>
        </div>
        <div class="xp" id="x-call" hidden>
          <div class="q">A cliente atendeu?</div>
          <div class="row" id="call-q"><button class="btn btn-g btn-sm" id="call-yes">Atendeu</button><button class="btn btn-r btn-sm" id="call-no">Não atendeu</button></div>
          <div id="call-form" hidden>
            <textarea id="call-sum" maxlength="1900" placeholder="Resumo da conversa…"></textarea>
            <div class="row" style="margin-top:6px"><button class="btn btn-s btn-sm" id="call-cancel">Cancelar</button><button class="btn btn-p btn-sm" id="call-send">Salvar</button></div>
          </div>
        </div>
        <div class="xp" id="x-wa" hidden>
          <textarea id="wa-sent" maxlength="1900" placeholder="Mensagem enviada… (ou selecione mensagens na conversa)"></textarea>
          <div class="q">Houve resposta?</div>
          <div class="row"><button class="btn btn-s btn-sm" id="wa-yes">Sim</button><button class="btn btn-s btn-sm" id="wa-no">Não</button></div>
          <textarea id="wa-reply" maxlength="1900" placeholder="Resposta da cliente…" hidden></textarea>
          <div class="row"><button class="btn btn-s btn-sm" id="wa-cancel">Cancelar</button><button class="btn btn-p btn-sm" id="wa-save" disabled>Salvar registro</button></div>
        </div>
        <div class="send"><input id="obs" maxlength="1900" placeholder="Registrar observação…"><button class="btn btn-p" id="obs-send" disabled aria-label="Enviar observação">➤</button></div>
      </div>`;
    }

    function showFound(contact, res, appUrl) {
      view = res;
      ui = { call: false, wa: false, waReply: null };
      const lead = res.lead;
      const d = res.deal;
      const link = d
        ? `${appUrl}/comercial/pipeline?negocio=${encodeURIComponent(d.id)}`
        : `${appUrl}/comercial/leads/${encodeURIComponent(lead.id)}`;
      const canWrite = res.me.canWrite;
      const stageSel = d
        ? `<div class="hd-row"><span title="Etapa">🔀</span><select id="h-stage" ${canWrite ? '' : 'disabled'}>${res.stages
            .map((s) => `<option value="${esc(s.id)}" ${s.id === d.stage.id ? 'selected' : ''}>${esc(s.name)}</option>`)
            .join('')}</select></div>`
        : '';
      const dealPick =
        res.openDeals.length > 1
          ? `<div class="hd-row"><span title="Negócio">📁</span><select id="h-deal">${res.openDeals
              .map(
                (o) =>
                  `<option value="${esc(o.id)}" ${d && o.id === d.id ? 'selected' : ''}>${esc(F.KIND_LABEL[o.kind] || o.kind)} · ${esc(o.stageName)}${o.eventDate ? ' · ' + esc(F.dateBR(o.eventDate)) : ''}</option>`,
              )
              .join('')}</select></div>`
          : '';
      panel.innerHTML = `${header(lead.fullName, null, `<a class="lk" href="${esc(link)}" target="_blank" rel="noopener">↗ Abrir no Gestor Beauty</a>`)}
          <div class="hd-row">
            <input id="h-phone" maxlength="30" value="${esc(F.formatPhone(lead.phone || contact.phone))}" placeholder="Telefone" ${canWrite ? '' : 'disabled'}>
            <button class="ic" id="h-copy" title="Copiar telefone" aria-label="Copiar telefone">⧉</button>
            ${canWrite ? '<button class="ic" id="h-phone-save" title="Salvar telefone" aria-label="Salvar telefone" hidden>✓</button>' : ''}
          </div>
          ${dealPick}${stageSel}
        </div>
        ${res.matchedBy === 'name' ? '<div class="note">Encontrado pelo nome: confira se é a mesma pessoa.</div>' : ''}
        <div class="body">
          ${remindersCard(res.reminders, canWrite)}
          ${dealCard(d, res)}
          ${historyCard(res.interactions)}
        </div>
        ${canWrite ? footer() : ''}`;
      wireHeader();
      wireFound(contact, res);
      open();
    }

    function wireFound(contact, res) {
      const lead = res.lead;
      const d = res.deal;
      const phone = $('h-phone');
      const phoneSave = $('h-phone-save');
      const origPhone = phone.value;
      $('h-copy').onclick = () => {
        navigator.clipboard.writeText(F.phoneDigits(phone.value)).then(() => toast('Telefone copiado.'));
      };
      if (phoneSave) {
        phone.oninput = () => (phoneSave.hidden = phone.value === origPhone);
        phoneSave.onclick = () => actions.updatePhone(lead.id, phone.value.trim());
      }
      if ($('h-deal')) $('h-deal').onchange = (e) => actions.selectDeal(e.target.value);
      if ($('h-stage') && d)
        $('h-stage').onchange = (e) => {
          e.target.disabled = true;
          actions.updateDeal(d.id, { stageId: e.target.value });
        };

      root.querySelectorAll('[data-rem]').forEach((b) => {
        b.onclick = () => {
          b.disabled = true;
          b.textContent = '…';
          actions.completeReminder(b.getAttribute('data-rem'));
        };
      });

      if (d && $('d-save')) {
        const date = $('d-date');
        const pkg = $('d-pkg');
        const disc = $('d-disc');
        const assignee = $('d-assignee');
        const save = $('d-save');
        let discValue = Number(d.discountAmount || 0).toFixed(2);
        const initial = {
          date: date.value,
          pkg: pkg.value,
          disc: discValue,
          assignee: assignee ? assignee.value : null,
        };
        const refresh = () => {
          const price = pkg.options[pkg.selectedIndex].getAttribute('data-price');
          $('d-final').textContent = F.money(F.finalAmount(price, discValue));
          save.disabled =
            date.value === initial.date &&
            pkg.value === initial.pkg &&
            discValue === initial.disc &&
            (!assignee || assignee.value === initial.assignee);
        };
        date.oninput = refresh;
        pkg.onchange = refresh;
        if (assignee) assignee.onchange = refresh;
        disc.oninput = () => {
          const c = F.centsInput(disc.value);
          disc.value = c.display;
          discValue = c.value;
          refresh();
        };
        save.onclick = () => {
          const changes = {};
          if (date.value !== initial.date) changes.eventDate = date.value || null;
          if (pkg.value !== initial.pkg) changes.packageId = pkg.value || null;
          if (discValue !== initial.disc) changes.discountAmount = discValue;
          if (assignee && assignee.value !== initial.assignee) changes.assigneeMemberId = assignee.value || null;
          save.disabled = true;
          save.textContent = 'Salvando…';
          actions.updateDeal(d.id, changes);
        };
      }

      if (!res.me.canWrite) return;
      const dealId = d ? d.id : null;
      const log = (type, notes) => actions.logInteraction({ leadId: lead.id, dealId, type, notes });

      // ligação
      const xCall = $('x-call');
      const xWa = $('x-wa');
      const qaCall = $('qa-call');
      const qaWa = $('qa-wa');
      const resetCall = () => {
        ui.call = false;
        xCall.hidden = true;
        qaCall.classList.remove('on');
        $('call-q').hidden = false;
        $('call-form').hidden = true;
        $('call-sum').value = '';
      };
      const resetWa = () => {
        ui.wa = false;
        ui.waReply = null;
        xWa.hidden = true;
        qaWa.classList.remove('on');
        $('wa-sent').value = '';
        $('wa-reply').value = '';
        $('wa-reply').hidden = true;
        $('wa-yes').classList.remove('btn-g');
        $('wa-no').classList.remove('btn-r');
        $('wa-save').disabled = true;
      };
      qaCall.onclick = () => {
        const on = !ui.call;
        resetWa();
        resetCall();
        ui.call = on;
        xCall.hidden = !on;
        qaCall.classList.toggle('on', on);
      };
      $('call-yes').onclick = () => {
        $('call-q').hidden = true;
        $('call-form').hidden = false;
        $('call-sum').focus();
      };
      $('call-no').onclick = () => {
        log('call', F.callNotes(false));
        resetCall();
      };
      $('call-cancel').onclick = resetCall;
      $('call-send').onclick = () => {
        log('call', F.callNotes(true, $('call-sum').value));
        resetCall();
      };

      // whatsapp
      const waValid = () => {
        const sent = $('wa-sent').value.trim();
        $('wa-save').disabled = !sent || ui.waReply === null || (ui.waReply === true && !$('wa-reply').value.trim());
      };
      ui.openWa = () => {
        if (ui.wa) return;
        resetCall();
        ui.wa = true;
        xWa.hidden = false;
        qaWa.classList.add('on');
      };
      qaWa.onclick = () => {
        if (ui.wa) resetWa();
        else ui.openWa();
      };
      $('wa-sent').oninput = waValid;
      $('wa-reply').oninput = waValid;
      $('wa-yes').onclick = () => {
        ui.waReply = true;
        $('wa-yes').classList.add('btn-g');
        $('wa-no').classList.remove('btn-r');
        $('wa-reply').hidden = false;
        $('wa-reply').focus();
        waValid();
      };
      $('wa-no').onclick = () => {
        ui.waReply = false;
        $('wa-no').classList.add('btn-r');
        $('wa-yes').classList.remove('btn-g');
        $('wa-reply').hidden = true;
        waValid();
      };
      $('wa-cancel').onclick = resetWa;
      $('wa-save').onclick = () => {
        log('whatsapp', F.whatsappNotes($('wa-sent').value, ui.waReply, $('wa-reply').value));
        resetWa();
      };

      // observação
      const obs = $('obs');
      const obsSend = $('obs-send');
      obs.oninput = () => (obsSend.disabled = !obs.value.trim());
      obs.onkeydown = (e) => {
        if (e.key === 'Enter' && obs.value.trim()) obsSend.click();
      };
      obsSend.onclick = () => {
        log('other', obs.value.trim().slice(0, 2000));
        obs.value = '';
        obsSend.disabled = true;
      };
    }

    /**
     * Texto das mensagens selecionadas na conversa. Com o "Sim" marcado vira a resposta;
     * senão vira a mensagem enviada.
     */
    function prefillWhatsApp(text) {
      if (!view || !view.me.canWrite || !ui.openWa) {
        toast('Abra a conversa de um lead para registrar.', false);
        return;
      }
      open(true);
      ui.openWa();
      const target = ui.waReply === true ? $('wa-reply') : $('wa-sent');
      target.value = text.slice(0, 1900);
      target.dispatchEvent(new Event('input'));
      target.focus();
    }

    // o WhatsApp não deve receber os atalhos digitados no painel
    ['keydown', 'keyup', 'keypress'].forEach((ev) => host.addEventListener(ev, (e) => e.stopPropagation()));

    return {
      open,
      close,
      toast,
      showIdle,
      showGroup,
      showLoading,
      showNotConfigured,
      showError,
      showNotFound,
      showFound,
      prefillWhatsApp,
    };
  }

  return { create, WIDTH };
})();
