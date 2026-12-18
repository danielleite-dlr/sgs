import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EMAIL_ADAPTER } from './email.tokens';
import { escapeHtml, renderEmail } from './email-layout';
import type { EmailAdapter } from './resend.adapter';
import type { Env } from '../config/env.schema';

/**
 * EmailService — e-mails transacionais do Gestor Beauty.
 * Delega para o token EMAIL_ADAPTER (ResendAdapter em produção,
 * TestEmailAdapter nos testes de integração). O HTML sai do `renderEmail`
 * (quick 261218-mrc): papel, cartão com o logo e botão roxo da marca.
 */
@Injectable()
export class EmailService {
  constructor(
    @Inject(EMAIL_ADAPTER) private readonly adapter: EmailAdapter,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private get appUrl(): string {
    return this.config.get('FRONTEND_URL', { infer: true });
  }

  async sendVerification(
    to: string,
    fullName: string,
    token: string,
  ): Promise<void> {
    const appUrl = this.appUrl;
    const link = `${appUrl}/verificar-email/sucesso?token=${encodeURIComponent(token)}`;
    await this.adapter.send({
      to,
      subject: 'Verifique seu e-mail — Gestor Beauty',
      html: renderEmail({
        appUrl,
        heading: `Olá, ${fullName}`,
        body: '<p style="margin: 0;">Confirme seu e-mail para terminar de criar sua conta.</p>',
        button: { label: 'Verificar minha conta', href: link },
        note: 'O link expira em 24 horas.',
      }),
      text: `Olá, ${fullName}. Verifique seu e-mail acessando: ${link}\n\nO link expira em 24 horas.`,
    });
  }

  async sendInvitation(
    to: string,
    salonName: string,
    inviterName: string,
    token: string,
  ): Promise<void> {
    const appUrl = this.appUrl;
    const link = `${appUrl}/convite/${encodeURIComponent(token)}`;
    await this.adapter.send({
      to,
      subject: `Convite para ${salonName} — Gestor Beauty`,
      html: renderEmail({
        appUrl,
        heading: `Convite para ${salonName}`,
        body:
          `<p style="margin: 0;">${escapeHtml(inviterName)} convidou você para entrar na ` +
          `equipe de ${escapeHtml(salonName)} no Gestor Beauty.</p>`,
        button: { label: 'Aceitar convite', href: link },
      }),
      text: `${inviterName} convidou você para ${salonName}. Aceitar: ${link}`,
    });
  }

  async sendContractDigest(
    to: string,
    orgName: string,
    items: { title: string; message: string; href: string }[],
  ): Promise<void> {
    const appUrl = this.appUrl;
    const li = items
      .map(
        (i) =>
          `<li style="margin: 0 0 10px;"><strong>${escapeHtml(i.title)}</strong><br>${escapeHtml(i.message)}<br>` +
          `<a href="${escapeHtml(`${appUrl}${i.href}`)}" style="color: #7E22CE;">Abrir</a></li>`,
      )
      .join('');
    const text = items.map((i) => `- ${i.title}: ${i.message} (${appUrl}${i.href})`).join('\n');
    await this.adapter.send({
      to,
      subject: `Pendências de contratos — ${orgName}`,
      html: renderEmail({
        appUrl,
        heading: 'Pendências de contratos',
        body:
          `<p style="margin: 0 0 12px;">Pendências abertas em ${escapeHtml(orgName)}:</p>` +
          `<ul style="margin: 0; padding-left: 20px;">${li}</ul>`,
      }),
      text: `Pendências abertas de contratos em ${orgName}:\n${text}`,
    });
  }
}
