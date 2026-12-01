'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../content/format.js');

test('formatPhone tira o 55 e formata celular e fixo', () => {
  assert.equal(F.formatPhone('5511987654321'), '(11) 98765-4321');
  assert.equal(F.formatPhone('1133334444'), '(11) 3333-4444');
  assert.equal(F.formatPhone(''), '');
  assert.equal(F.formatPhone('123'), '123');
});

test('centsInput trata digitação como centavos', () => {
  assert.deepEqual(F.centsInput('12345'), { display: F.money(123.45), value: '123.45' });
  assert.deepEqual(F.centsInput(''), { display: '', value: '0.00' });
  assert.equal(F.centsInput('R$ 1.000,00').value, '1000.00');
});

test('finalAmount nunca fica negativo e sem pacote é null', () => {
  assert.equal(F.finalAmount('900.00', '100.00'), '800.00');
  assert.equal(F.finalAmount('100.00', '300.00'), '0.00');
  assert.equal(F.finalAmount('', '10'), null);
});

test('textos de ligação e WhatsApp', () => {
  assert.equal(F.callNotes(false), 'Não atendeu.');
  assert.equal(F.callNotes(true, '  quer orçamento '), 'Atendeu: quer orçamento');
  assert.equal(F.callNotes(true, ''), 'Atendeu.');
  assert.equal(F.whatsappNotes('Oi', true, 'Olá'), 'Enviado: "Oi"\nResposta: "Olá"');
  assert.equal(F.whatsappNotes('Oi', false), 'Enviado: "Oi"\nSem resposta.');
  assert.equal(F.whatsappNotes('x'.repeat(3000), null).length, 2000);
});

test('selectionLine usa o cabeçalho da mensagem do WhatsApp', () => {
  assert.equal(F.selectionLine('[10:32, 01/12/2026] Ana Souza: ', ' Oi! '), 'Ana Souza (10:32): Oi!');
  assert.equal(F.selectionLine('', 'texto'), 'texto');
  assert.equal(F.selectionLine('[10:32, 01/12/2026] Ana: ', '  '), '');
});

test('esc, initials, sinceText, nameIsPhone, dateBR', () => {
  assert.equal(F.esc('<a href="x">\'</a>'), '&lt;a href=&quot;x&quot;&gt;&#39;&lt;/a&gt;');
  assert.equal(F.initials('Ana Maria Souza'), 'AS');
  assert.equal(F.initials(''), '?');
  const now = Date.parse('2026-12-10T12:00:00Z');
  assert.equal(F.sinceText('2026-12-10T08:00:00Z', now), 'hoje');
  assert.equal(F.sinceText('2026-12-07T12:00:00Z', now), '3 dias');
  assert.equal(F.nameIsPhone('+55 11 91499-6676'), true);
  assert.equal(F.nameIsPhone('Ana'), false);
  assert.equal(F.dateBR('2027-05-10'), '10/05/2027');
});
