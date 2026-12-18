import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../database/prisma.service';
import { SiteLeadService } from './site-lead.service';

function montar() {
  const create = jest.fn().mockResolvedValue({ id: 'x' });
  const prisma = { siteLead: { create } } as unknown as PrismaService;
  return { service: new SiteLeadService(prisma), create };
}

const valido = {
  fullName: 'Jéssica Seixas',
  phone: '(11) 98888-7777',
  email: 'Jessica@Studio.com.br',
  segment: 'salao',
};

/** Qual código de erro o serviço devolveu. */
async function codigoDoErro(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (e) {
    expect(e).toBeInstanceOf(BadRequestException);
    return ((e as BadRequestException).getResponse() as { code: string }).code;
  }
  throw new Error('esperava BadRequestException e não veio nenhuma');
}

describe('SiteLeadService', () => {
  it('grava o lead e devolve a mensagem de sucesso', async () => {
    const { service, create } = montar();
    const r = await service.submit(valido, 'Mozilla/5.0');
    expect(r).toEqual({ ok: true, message: expect.stringContaining('Recebemos seu contato') });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].data).toMatchObject({
      fullName: 'Jéssica Seixas',
      phone: '(11) 98888-7777',
      segment: 'salao',
      userAgent: 'Mozilla/5.0',
    });
  });

  it('guarda o e-mail em minúsculas, para o painel não ver duas pessoas onde há uma', async () => {
    const { service, create } = montar();
    await service.submit(valido);
    expect(create.mock.calls[0][0].data.email).toBe('jessica@studio.com.br');
  });

  it('guarda a chave do telefone sem o 55 e sem o 9º dígito', async () => {
    const { service, create } = montar();
    await service.submit({ ...valido, phone: '+55 (11) 98888-7777' });
    expect(create.mock.calls[0][0].data.phoneKey).toBe('1188887777');
  });

  it('corta o user-agent em 255 caracteres', async () => {
    const { service, create } = montar();
    await service.submit(valido, 'x'.repeat(400));
    expect(create.mock.calls[0][0].data.userAgent).toHaveLength(255);
  });

  it('responde ok sem gravar quando o honeypot vem preenchido', async () => {
    const { service, create } = montar();
    const r = await service.submit({ ...valido, website: 'http://spam' });
    expect(r.ok).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    ['nome de uma letra só', { ...valido, fullName: 'J' }, 'NAME_INVALID'],
    ['nome vazio', { ...valido, fullName: '   ' }, 'NAME_INVALID'],
    ['nome com mais de 120', { ...valido, fullName: 'a'.repeat(121) }, 'NAME_INVALID'],
    ['telefone sem DDD', { ...valido, phone: '98888-7777' }, 'PHONE_INVALID'],
    ['telefone com letra', { ...valido, phone: 'liga pra mim' }, 'PHONE_INVALID'],
    ['e-mail sem arroba', { ...valido, email: 'jessica.com.br' }, 'EMAIL_INVALID'],
    ['segmento fora da lista', { ...valido, segment: 'barbearia' }, 'SEGMENT_INVALID'],
    ['segmento ausente', { ...valido, segment: undefined }, 'SEGMENT_INVALID'],
  ])('recusa %s', async (_caso, corpo, codigo) => {
    const { service, create } = montar();
    expect(await codigoDoErro(() => service.submit(corpo))).toBe(codigo);
    expect(create).not.toHaveBeenCalled();
  });

  it('recusa corpo que não é objeto sem explodir', async () => {
    const { service } = montar();
    expect(await codigoDoErro(() => service.submit(null))).toBe('NAME_INVALID');
    expect(await codigoDoErro(() => service.submit('oi'))).toBe('NAME_INVALID');
  });
});
