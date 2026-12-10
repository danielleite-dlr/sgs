import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { PlatformLogService } from './platform-log.service';
import { MESSAGE_MAX, URL_MAX, cleanText } from './platform-log.redact';

/** Campos aceitos do navegador. Nada fora desta lista entra no log. */
interface ClientErrorBody {
  message?: unknown;
  stack?: unknown;
  url?: unknown;
  component?: unknown;
}

const STACK_FROM_BROWSER_MAX = 4000;

/**
 * Quick 261209-log: a tela do usuário reporta a própria quebra.
 *
 * Rota pública de propósito — a tela branca costuma acontecer justamente quando
 * a sessão não carregou. Por isso ela é estreita: campos fixos, tamanho cortado,
 * texto achatado (sem quebra de linha, para ninguém escrever linhas falsas no
 * log) e limite de 10 por minuto por IP. Nada do corpo decide organização ou
 * usuário: um relato anônimo não pode se passar por um salão.
 */
@Public()
@Controller('public/client-errors')
@UseGuards(ThrottlerGuard)
export class ClientErrorController {
  constructor(private readonly log: PlatformLogService) {}

  @Post()
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async report(@Body() body: ClientErrorBody): Promise<void> {
    const message = cleanText(body?.message, MESSAGE_MAX);
    if (!message) return; // sem mensagem não há o que registrar
    await this.log.write({
      kind: 'client_error',
      code: 'CLIENT_CRASH',
      operation: cleanText(body?.component, 120),
      message,
      stack: cleanText(body?.stack, STACK_FROM_BROWSER_MAX),
      url: cleanText(body?.url, URL_MAX),
    });
  }
}
