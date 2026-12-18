import { BadRequestException, Injectable } from '@nestjs/common';
import { phoneDigits, phoneKey } from '../commercial/commercial-phone';
import { PrismaService } from '../database/prisma.service';

/** Os segmentos que o formulário do site oferece. Espelha o CHECK da migration. */
export const SEGMENTOS = ['salao', 'estetica', 'esmalteria', 'noivas', 'outros'] as const;
export type Segmento = (typeof SEGMENTOS)[number];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUCESSO = 'Recebemos seu contato. Em breve falamos com você.';

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const bad = (code: string, message: string) => new BadRequestException({ code, message });

export interface SiteLeadResultado {
  ok: true;
  message: string;
}

/**
 * Quick 261218-frm: o formulário de contato do site institucional.
 *
 * Quem envia ainda não é salão nenhum — não tem organização, não tem sessão.
 * Por isso a gravação é no PrismaService direto (tabela de plataforma, sem RLS)
 * e não no cliente por tenant.
 *
 * Nada do corpo decide organização ou usuário, e nem o corpo nem o IP vão para
 * o log: telefone e e-mail de visitante não aparecem em stdout.
 */
@Injectable()
export class SiteLeadService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(body: unknown, userAgent?: string): Promise<SiteLeadResultado> {
    const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;

    // Honeypot: o campo fica escondido na tela, então só robô preenche. Responde
    // como se tivesse dado certo, para o robô não aprender que foi barrado.
    if (str(b.website) !== '') return { ok: true, message: SUCESSO };

    const fullName = str(b.fullName);
    if (fullName.length < 2 || fullName.length > 120) {
      throw bad('NAME_INVALID', 'Informe seu nome (de 2 a 120 caracteres).');
    }

    const phone = str(b.phone);
    const digitos = phoneDigits(phone);
    if (digitos === null) {
      throw bad('PHONE_INVALID', 'Telefone inválido: informe DDD e número.');
    }

    const email = str(b.email).toLowerCase();
    if (email.length > 255 || !EMAIL_RE.test(email)) {
      throw bad('EMAIL_INVALID', 'E-mail inválido.');
    }

    const segment = str(b.segment);
    if (!(SEGMENTOS as readonly string[]).includes(segment)) {
      throw bad('SEGMENT_INVALID', 'Escolha o segmento do seu negócio.');
    }

    await this.prisma.siteLead.create({
      data: {
        fullName,
        phone: phone.slice(0, 40),
        phoneKey: phoneKey(phone) ?? digitos,
        email,
        segment,
        userAgent: userAgent ? userAgent.slice(0, 255) : null,
      },
    });

    return { ok: true, message: SUCESSO };
  }
}
