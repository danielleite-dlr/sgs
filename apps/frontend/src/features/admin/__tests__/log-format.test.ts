import { describe, expect, it } from 'vitest';
import {
  describeAction,
  describeKind,
  formatLogTime,
  isAuthSuccess,
  periodFrom,
  summarizeMetadata,
} from '../lib/log-format';

describe('describeAction', () => {
  it('traduz o que conhece', () => {
    expect(describeAction('appointment.create')).toBe('Agendamento criado');
    expect(describeAction('comanda.payment.add')).toBe('Pagamento lançado');
  });

  it('ação nova aparece pelo próprio código, sem esperar tradução', () => {
    expect(describeAction('algo.novo.amanha')).toBe('algo.novo.amanha');
  });
});

describe('describeKind', () => {
  it('nomeia os três tipos e repassa o desconhecido', () => {
    expect(describeKind('server_error')).toBe('Erro do servidor');
    expect(describeKind('client_error')).toBe('Quebra na tela');
    expect(describeKind('auth')).toBe('Acesso');
    expect(describeKind('outro')).toBe('outro');
  });
});

describe('isAuthSuccess', () => {
  it('só LOGIN_OK não é problema', () => {
    expect(isAuthSuccess('LOGIN_OK')).toBe(true);
    expect(isAuthSuccess('LOGIN_WRONG_PASSWORD')).toBe(false);
    expect(isAuthSuccess(null)).toBe(false);
  });
});

describe('periodFrom', () => {
  const agora = new Date(2026, 11, 9, 15, 30);

  it('hoje começa no começo do dia, não 24h atrás', () => {
    expect(periodFrom('hoje', agora)).toBe(new Date(2026, 11, 9).toISOString());
  });

  it('7 e 30 dias incluem o dia de hoje', () => {
    expect(periodFrom('7d', agora)).toBe(new Date(2026, 11, 3).toISOString());
    expect(periodFrom('30d', agora)).toBe(new Date(2026, 10, 10).toISOString());
  });

  it('tudo não filtra', () => {
    expect(periodFrom('tudo', agora)).toBeNull();
  });
});

describe('formatLogTime', () => {
  it('escreve dia/mês e hora', () => {
    expect(formatLogTime(new Date(2026, 11, 9, 15, 42).toISOString())).toBe('09/12 15:42');
  });

  it('data inválida não quebra a linha da tabela', () => {
    expect(formatLogTime('nao-e-data')).toBe('—');
  });
});

describe('summarizeMetadata', () => {
  it('junta os pares em uma linha', () => {
    expect(summarizeMetadata({ method: 'cash', amount: '200.00' })).toBe(
      'method: cash · amount: 200.00',
    );
  });

  it('objeto aninhado vira JSON e vazio vira string vazia', () => {
    expect(summarizeMetadata({ de: { startsAt: 'x' } })).toBe('de: {"startsAt":"x"}');
    expect(summarizeMetadata({})).toBe('');
  });
});
