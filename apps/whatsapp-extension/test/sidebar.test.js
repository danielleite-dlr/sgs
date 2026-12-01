'use strict';
/* Painel no jsdom: desenha cada estado e confere o que cada botão manda para o content.js. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require(require.resolve('jsdom', { paths: [path.join(__dirname, '../../frontend')] }));

function setup() {
  const dom = new JSDOM('<!doctype html><body><div id="app"></div></body>', { runScripts: 'outside-only', url: 'https://web.whatsapp.com/' });
  const w = dom.window;
  for (const f of ['../content/format.js', '../content/sidebar.js']) {
    w.eval(fs.readFileSync(path.join(__dirname, f), 'utf8'));
  }
  const calls = [];
  const rec = (name) => (...args) => {
    calls.push([name, ...args]);
    return Promise.resolve();
  };
  const actions = {
    reload: rec('reload'),
    openOptions: rec('openOptions'),
    selectDeal: rec('selectDeal'),
    createLead: rec('createLead'),
    updatePhone: rec('updatePhone'),
    updateDeal: rec('updateDeal'),
    logInteraction: rec('logInteraction'),
    completeReminder: rec('completeReminder'),
  };
  const sb = w.SGSSidebar.create(actions, { shadowMode: 'open' });
  const root = w.document.getElementById('sgs-ext-host').shadowRoot;
  const $ = (id) => root.getElementById(id);
  const click = (id) => $(id).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (id, v) => {
    $(id).value = v;
    $(id).dispatchEvent(new w.Event('input'));
  };
  const last = () => JSON.parse(JSON.stringify(calls.at(-1)));
  return { w, sb, root, $, click, type, calls, last };
}

const me = { memberId: 'm1', displayName: 'Bia', scopeAll: true, canWrite: true };
const deal = {
  id: 'd1', kind: 'noiva', beneficiaryName: null, eventDate: '2027-05-10', overdue: true,
  stage: { id: 's1', name: 'Novo' }, package: { id: 'p1', name: 'Noiva Premium' }, packageName: 'Noiva Premium',
  packagePrice: '1000.00', discountAmount: '0.00', finalAmount: '1000.00',
  assignee: { id: 'm1', displayName: 'Bia' }, stageEnteredAt: new Date(Date.now() - 3 * 864e5).toISOString(),
};
const found = (over = {}) => ({
  found: true, me, matchedBy: 'phone',
  lead: { id: 'l1', fullName: 'Ana <Souza>', phone: '11987654321' },
  deal, openDeals: [{ id: 'd1', kind: 'noiva', stageName: 'Novo', eventDate: '2027-05-10' }], closedDeals: 0,
  stages: [{ id: 's1', name: 'Novo' }, { id: 's2', name: 'Contato' }],
  interactions: [
    { id: 'i1', type: 'system', notes: 'Negócio criado', occurredAt: new Date().toISOString(), author: 'Bia' },
    { id: 'i2', type: 'call', notes: '<b>x</b>', occurredAt: new Date().toISOString(), author: null },
  ],
  reminders: [{ id: 'r1', title: 'Ligar', dueAt: new Date().toISOString(), source: 'auto', overdue: true }],
  packages: [{ id: 'p1', name: 'Noiva Premium', price: '1000.00' }, { id: 'p2', name: 'Básico', price: '500.00' }],
  assignees: [{ id: 'm1', displayName: 'Bia' }, { id: 'm2', displayName: 'Carla' }],
  ...over,
});
const contact = { name: 'Ana Souza', phone: '5511987654321' };

test('estados simples e abertura do painel', () => {
  const t = setup();
  t.sb.showIdle();
  assert.match(t.root.textContent, /Abra uma conversa/);
  t.sb.showNotConfigured();
  assert.ok(t.$('panel').classList.contains('open'));
  t.click('opts');
  assert.equal(t.calls.at(-1)[0], 'openOptions');
  assert.match(t.w.document.getElementById('app').style.width, /calc/);
  t.sb.showError('Ana', 'Sem conexão', true);
  t.click('retry');
  assert.equal(t.calls.at(-1)[0], 'reload');
});

test('não encontrado: cadastra com nome, telefone, tipo e data', () => {
  const t = setup();
  t.sb.showNotFound({ name: '+55 11 98765-4321', phone: '5511987654321' }, { found: false, me, client: { id: 'c', fullName: 'Ana Cliente' } });
  assert.equal(t.$('nf-name').value, ''); // nome que é telefone não vira nome
  assert.equal(t.$('nf-phone').value, '(11) 98765-4321');
  assert.match(t.root.textContent, /Ana Cliente/);
  t.$('nf-name').value = 'Ana Nova';
  t.$('nf-kind').value = 'debutante';
  t.$('nf-date').value = '2027-01-02';
  t.$('nf').dispatchEvent(new t.w.Event('submit', { cancelable: true }));
  assert.deepEqual(t.last(), ['createLead', { fullName: 'Ana Nova', phone: '(11) 98765-4321', kind: 'debutante', eventDate: '2027-01-02' }]);
});

test('encontrado: escapa HTML, mostra lembrete, negócio e histórico', () => {
  const t = setup();
  t.sb.showFound(contact, found(), 'https://sgs.test');
  const html = t.root.innerHTML;
  assert.ok(!html.includes('<b>x</b>'));
  assert.ok(html.includes('Ana &lt;Souza&gt;'));
  assert.match(t.root.textContent, /Prazo estourado/);
  assert.match(t.root.textContent, /Atrasado/);
  assert.equal(t.root.querySelector('a.lk').getAttribute('href'), 'https://sgs.test/comercial/pipeline?negocio=d1');
  assert.equal(t.root.querySelectorAll('.ti').length, 2);
  assert.equal(t.$('d-save').disabled, true);
});

test('negócio: pacote e desconto recalculam o valor e salvam só o que mudou', () => {
  const t = setup();
  t.sb.showFound(contact, found(), 'https://sgs.test');
  t.$('d-pkg').value = 'p2';
  t.$('d-pkg').dispatchEvent(new t.w.Event('change'));
  t.type('d-disc', '5000');
  assert.match(t.$('d-final').textContent, /450,00/);
  assert.equal(t.$('d-save').disabled, false);
  t.click('d-save');
  assert.deepEqual(t.last(), ['updateDeal', 'd1', { packageId: 'p2', discountAmount: '50.00' }]);
});

test('etapa salva na hora; lembrete resolve; telefone salva quando muda', () => {
  const t = setup();
  t.sb.showFound(contact, found(), 'https://sgs.test');
  t.$('h-stage').value = 's2';
  t.$('h-stage').dispatchEvent(new t.w.Event('change'));
  assert.deepEqual(t.last(), ['updateDeal', 'd1', { stageId: 's2' }]);
  t.root.querySelector('[data-rem]').dispatchEvent(new t.w.MouseEvent('click'));
  assert.deepEqual(t.last(), ['completeReminder', 'r1']);
  assert.equal(t.$('h-phone-save').hidden, true);
  t.type('h-phone', '(11) 90000-0000');
  assert.equal(t.$('h-phone-save').hidden, false);
  t.click('h-phone-save');
  assert.deepEqual(t.last(), ['updatePhone', 'l1', '(11) 90000-0000']);
});

test('rodapé: ligação, WhatsApp com resposta e observação', () => {
  const t = setup();
  t.sb.showFound(contact, found(), 'https://sgs.test');
  t.click('qa-call');
  t.click('call-no');
  assert.deepEqual(t.last(), ['logInteraction', { leadId: 'l1', dealId: 'd1', type: 'call', notes: 'Não atendeu.' }]);
  t.click('qa-call');
  t.click('call-yes');
  t.$('call-sum').value = 'quer orçamento';
  t.click('call-send');
  assert.equal(t.calls.at(-1)[1].notes, 'Atendeu: quer orçamento');

  t.click('qa-wa');
  t.type('wa-sent', 'Oi');
  assert.equal(t.$('wa-save').disabled, true); // falta dizer se respondeu
  t.click('wa-yes');
  assert.equal(t.$('wa-save').disabled, true); // falta a resposta
  t.sb.prefillWhatsApp('Ana (10:00): Tudo bem'); // com "Sim" marcado vira a resposta
  assert.equal(t.$('wa-reply').value, 'Ana (10:00): Tudo bem');
  t.click('wa-save');
  assert.deepEqual(t.last(), ['logInteraction', { leadId: 'l1', dealId: 'd1', type: 'whatsapp', notes: 'Enviado: "Oi"\nResposta: "Ana (10:00): Tudo bem"' }]);

  t.type('obs', 'visitou o ateliê');
  t.click('obs-send');
  assert.deepEqual(t.last(), ['logInteraction', { leadId: 'l1', dealId: 'd1', type: 'other', notes: 'visitou o ateliê' }]);
});

test('só leitura e atendente: sem rodapé, sem salvar, responsável em texto', () => {
  const t = setup();
  t.sb.showFound(contact, found({ me: { ...me, scopeAll: false, canWrite: false }, matchedBy: 'name' }), 'https://sgs.test');
  assert.equal(t.$('qa-call'), null);
  assert.equal(t.$('d-save'), null);
  assert.equal(t.$('d-assignee'), null);
  assert.match(t.root.textContent, /Encontrado pelo nome/);
});

test('fechar mostra a aba e um chat novo não reabre sozinho', () => {
  const t = setup();
  t.sb.showFound(contact, found(), 'https://sgs.test');
  t.click('close');
  assert.equal(t.$('panel').classList.contains('open'), false);
  assert.equal(t.$('tab').hidden, false);
  t.sb.showLoading('Outra');
  assert.equal(t.$('panel').classList.contains('open'), false);
  t.click('tab');
  assert.equal(t.$('panel').classList.contains('open'), true);
});

test('sem negócio aberto e vários negócios', () => {
  const t = setup();
  t.sb.showFound(contact, found({ deal: null, openDeals: [], closedDeals: 2 }), 'https://sgs.test');
  assert.match(t.root.textContent, /Sem negócio aberto \(2 fechados\)/);
  assert.equal(t.root.querySelector('a.lk').getAttribute('href'), 'https://sgs.test/comercial/leads/l1');
  const t2 = setup();
  t2.sb.showFound(contact, found({ openDeals: [{ id: 'd1', kind: 'noiva', stageName: 'Novo' }, { id: 'd2', kind: 'debutante', stageName: 'Contato' }] }), 'x');
  t2.$('h-deal').value = 'd2';
  t2.$('h-deal').dispatchEvent(new t2.w.Event('change'));
  assert.deepEqual(t2.last(), ['selectDeal', 'd2']);
});
