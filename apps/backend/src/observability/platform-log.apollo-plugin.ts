import { Injectable } from '@nestjs/common';
import type { ApolloServerPlugin, GraphQLRequestListener } from '@apollo/server';
import type { JwtAccessPayload } from '../auth/types';
import { isExpectedGraphqlError } from './platform-log.classify';
import { redactVariables } from './platform-log.redact';
import { PlatformLogService } from './platform-log.service';

interface SgsContext {
  req?: { user?: JwtAccessPayload; id?: string; headers?: Record<string, unknown> };
  tenant?: { organizationId?: string };
}

/**
 * Quick 261209-log: captura exceção de resolver.
 *
 * É plugin do Apollo, e não o `formatError`, porque só aqui dá para saber quem
 * estava chamando: `contextValue` é o mesmo objeto que os decorators
 * `@CurrentUser()` e `@CurrentTenant()` leem.
 *
 * Só falha de verdade entra: erro de negócio do SGS volta dentro do payload
 * (`errors: [UserError]`) e nunca passa por aqui; validação, sessão vencida e
 * falta de permissão são filtradas por `isExpectedGraphqlError`.
 */
@Injectable()
export class PlatformLogApolloPlugin implements ApolloServerPlugin {
  constructor(private readonly log: PlatformLogService) {}

  async requestDidStart(): Promise<GraphQLRequestListener<never>> {
    const log = this.log;
    return {
      async didEncounterErrors(ctx): Promise<void> {
        const context = (ctx.contextValue ?? {}) as SgsContext;
        const user = context.req?.user;
        const headers = context.req?.headers ?? {};
        const requestId =
          typeof headers['x-request-id'] === 'string'
            ? (headers['x-request-id'] as string)
            : (context.req?.id ?? null);
        const userAgent =
          typeof headers['user-agent'] === 'string'
            ? (headers['user-agent'] as string)
            : null;

        for (const error of ctx.errors) {
          if (isExpectedGraphqlError(error)) continue;
          const code = error.extensions?.['code'];
          log.record({
            kind: 'server_error',
            organizationId: context.tenant?.organizationId ?? null,
            userId: user?.sub ?? null,
            actorEmail: user?.email ?? null,
            code: typeof code === 'string' ? code : 'INTERNAL',
            operation: ctx.operationName ?? ctx.request.operationName ?? null,
            message: error.message,
            stack: error.stack ?? null,
            requestId,
            userAgent,
            metadata: {
              path: error.path ?? null,
              variables: redactVariables(ctx.request.variables),
            },
          });
        }
      },
    };
  }
}
