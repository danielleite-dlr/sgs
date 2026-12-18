import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { EMAIL_ADAPTER } from '../../src/email/email.module';
import { ANTHROPIC_CLIENT } from '../../src/bridal/ai/anthropic-client';
import { createFastifyAdapter } from '../../src/http/fastify-adapter';
import { TestEmailAdapter } from '../../src/email/test-email.adapter';
import { adminPrisma } from './setup';

/**
 * Quick 261218-frm: POST /public/site-leads.
 *
 * Sem fixture de organização de propósito: o interessado do site não tem
 * tenant, e a rota precisa funcionar justamente para quem não tem conta.
 */
describe('Formulário de contato do site institucional', () => {
  let app: INestApplication;
  const marca = `frm-${Date.now()}`;
  const email = (s = '') => `${marca}${s}@exemplo.com.br`;

  const corpo = (extra: Record<string, unknown> = {}) => ({
    fullName: 'Jéssica Seixas',
    phone: '(11) 98888-7777',
    email: email(),
    segment: 'salao',
    ...extra,
  });

  const post = (ip: string, body: unknown) =>
    request(app.getHttpServer())
      .post('/public/site-leads')
      .set('X-Forwarded-For', ip)
      .send(body as object);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EMAIL_ADAPTER)
      .useClass(TestEmailAdapter)
      .overrideProvider(ANTHROPIC_CLIENT)
      .useValue(null)
      .compile();
    app = moduleRef.createNestApplication(createFastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await adminPrisma.siteLead.deleteMany({ where: { email: { startsWith: marca } } });
    await app.close();
  });

  it('grava o lead e responde 201 sem cache nem indexação', async () => {
    const r = await post('198.51.100.1', corpo());
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ ok: true });
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.headers['x-robots-tag']).toBe('noindex');

    const linhas = await adminPrisma.siteLead.findMany({
      where: { email: { startsWith: marca } },
    });
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({
      fullName: 'Jéssica Seixas',
      phoneKey: '1188887777',
      segment: 'salao',
    });
  });

  it('recusa segmento fora da lista sem gravar', async () => {
    const antes = await adminPrisma.siteLead.count({ where: { email: { startsWith: marca } } });
    const r = await post('198.51.100.2', corpo({ segment: 'barbearia', email: email('-b') }));
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('SEGMENT_INVALID');
    expect(await adminPrisma.siteLead.count({ where: { email: { startsWith: marca } } })).toBe(
      antes,
    );
  });

  it('honeypot preenchido responde 201 e não grava', async () => {
    const antes = await adminPrisma.siteLead.count({ where: { email: { startsWith: marca } } });
    const r = await post('198.51.100.3', corpo({ website: 'http://spam', email: email('-h') }));
    expect(r.status).toBe(201);
    expect(await adminPrisma.siteLead.count({ where: { email: { startsWith: marca } } })).toBe(
      antes,
    );
  });

  it('6º envio do mesmo IP no minuto recebe 429; outro IP não é afetado', async () => {
    const ip = '198.51.100.44';
    // Corpo inválido de propósito: o teste é do limite por IP, não da gravação.
    const invalido = () => post(ip, corpo({ fullName: 'J' }));
    for (let i = 0; i < 5; i++) {
      expect((await invalido()).status).toBe(400);
    }
    expect((await invalido()).status).toBe(429);
    expect((await post('198.51.100.45', corpo({ fullName: 'J' }))).status).toBe(400);
  });
});
