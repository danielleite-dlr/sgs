import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  UseGuards,
  applyDecorators,
  Header,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { SiteLeadService } from './site-lead.service';

/** O que o visitante mandou não é cacheável nem indexável. */
const RespostaPrivada = () =>
  applyDecorators(
    Header('Cache-Control', 'no-store'),
    Header('X-Robots-Tag', 'noindex'),
    Header('Referrer-Policy', 'no-referrer'),
  );

/**
 * Quick 261218-frm: o formulário do site institucional posta aqui.
 *
 * Público de propósito — quem preenche não tem conta ainda. Por isso a rota é
 * estreita: campos fixos, honeypot no serviço e 5 envios por minuto por IP. O
 * nginx do host do site já proxya /public/ para cá, então o site chama em
 * same-origin, sem CORS.
 *
 * @Public(): o JwtAuthGuard global é GraphQL-bound. O ThrottlerGuard usa as
 * opções do ThrottlerModule global (registrado em ContractAcceptanceModule);
 * não há novo forRoot aqui.
 */
@Public()
@Controller('public/site-leads')
@UseGuards(ThrottlerGuard)
export class SiteLeadController {
  constructor(private readonly leads: SiteLeadService) {}

  @Post()
  @HttpCode(201)
  @RespostaPrivada()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  submit(@Body() body: unknown, @Headers('user-agent') userAgent?: string) {
    return this.leads.submit(body, userAgent);
  }
}
