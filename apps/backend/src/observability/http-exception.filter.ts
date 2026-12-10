import {
  ArgumentsHost,
  Catch,
  HttpException,
  Injectable,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { isServerFailureStatus } from './platform-log.classify';
import { PlatformLogService } from './platform-log.service';

/**
 * Quick 261209-log: falha nas rotas REST (as públicas de lead, contrato e
 * extensão do WhatsApp, e o health). Só 5xx entra: 404 e 429 são resposta.
 *
 * **Só HTTP.** Filtro global pega o GraphQL também, e ali o
 * `BaseExceptionFilter` tentaria escrever uma resposta HTTP numa requisição que
 * não é — era o `res.hasHeader is not a function` que transformava erro de
 * permissão em INTERNAL_SERVER_ERROR. Por isso o GraphQL é devolvido intacto:
 * quem registra o log dele é o plugin do Apollo, e quem formata o erro continua
 * sendo o driver, como antes deste quick.
 */
@Injectable()
@Catch()
export class PlatformLogExceptionFilter extends BaseExceptionFilter {
  constructor(private readonly log: PlatformLogService) {
    super();
  }

  override catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType<'graphql' | 'http' | 'ws'>() !== 'http') throw exception;

    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    if (isServerFailureStatus(status)) {
      const req = host.switchToHttp().getRequest<{
        method?: string;
        url?: string;
        headers?: Record<string, unknown>;
        id?: string;
      }>();
      const userAgent = req?.headers?.['user-agent'];
      this.log.record({
        kind: 'server_error',
        code: `HTTP_${status}`,
        operation: `${req?.method ?? 'REQ'} ${req?.url ?? ''}`.trim(),
        message: exception instanceof Error ? exception.message : String(exception),
        stack: exception instanceof Error ? (exception.stack ?? null) : null,
        requestId: req?.id ?? null,
        userAgent: typeof userAgent === 'string' ? userAgent : null,
      });
    }
    super.catch(exception, host);
  }
}
