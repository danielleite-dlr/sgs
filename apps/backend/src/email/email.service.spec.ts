import { ConfigService } from '@nestjs/config';
import { EmailService } from './email.service';
import { TestEmailAdapter } from './test-email.adapter';

const APP = 'https://sgs.jessicaseixasmakeup.com.br';

function montar(): { service: EmailService; adapter: TestEmailAdapter } {
  const adapter = new TestEmailAdapter();
  const config = { get: () => APP } as unknown as ConfigService;
  return { service: new EmailService(adapter, config as never), adapter };
}

describe('EmailService — marca Gestor Beauty (261218-mrc)', () => {
  it('verificação: assunto da marca, logo, botão roxo e texto puro mantido', async () => {
    const { service, adapter } = montar();
    await service.sendVerification('ana@exemplo.com', 'Ana', 'tok-1');
    const email = adapter.lastSent!;

    expect(email.subject).toBe('Verifique seu e-mail — Gestor Beauty');
    expect(email.subject).not.toContain('SGS');
    expect(email.html).toContain(`${APP}/email/logo-gestor-beauty.png`);
    expect(email.html).toContain('alt="Gestor Beauty"');
    expect(email.html).toContain('#7E22CE');
    expect(email.html).toContain('Verificar minha conta');
    expect(email.html).toContain(`${APP}/verificar-email/sucesso?token=tok-1`);
    expect(email.html).toContain('O link expira em 24 horas.');
    expect(email.text).toContain('O link expira em 24 horas.');
  });

  it('convite: assunto com o salão e sem "SGS"', async () => {
    const { service, adapter } = montar();
    await service.sendInvitation('bia@exemplo.com', 'Studio JS', 'Jessica', 'tok-2');
    const email = adapter.lastSent!;

    expect(email.subject).toBe('Convite para Studio JS — Gestor Beauty');
    expect(email.html).toContain('Jessica');
    expect(email.html).toContain('Aceitar convite');
    expect(email.html).toContain(`${APP}/convite/tok-2`);
  });

  it('convite: nome com HTML é escapado no corpo', async () => {
    const { service, adapter } = montar();
    await service.sendInvitation('bia@exemplo.com', 'Studio <b>JS</b>', 'Jessica', 'tok-3');
    const html = adapter.lastSent!.html;

    expect(html).toContain('Studio &lt;b&gt;JS&lt;/b&gt;');
    expect(html).not.toContain('Studio <b>JS</b>');
  });

  it('pendências de contrato: lista com link e sem marca errada', async () => {
    const { service, adapter } = montar();
    await service.sendContractDigest('eu@exemplo.com', 'Studio JS', [
      { title: 'Contrato 12', message: 'Sem aceite há 5 dias', href: '/contratos/12' },
    ]);
    const email = adapter.lastSent!;

    expect(email.subject).toBe('Pendências de contratos — Studio JS');
    expect(email.html).toContain('Contrato 12');
    expect(email.html).toContain(`${APP}/contratos/12`);
    expect(email.html).toContain('alt="Gestor Beauty"');
    expect(email.html).not.toContain('SGS');
  });
});
