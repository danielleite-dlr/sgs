import { Body, Controller, Headers, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../../auth/decorators/public.decorator';
import { ZapSignWebhookService, type ZapSignWebhookBody } from './zapsign-webhook.service';

/**
 * Callback da ZapSign (fase 16).
 *
 * A ZapSign **não assina o callback** com HMAC: o controle de origem documentado é
 * cadastrar um header nosso no painel deles e conferi-lo aqui. Por isso o segredo é
 * gerado pelo sistema, é diferente do token da API e a comparação é em tempo constante.
 *
 * A empresa vem na URL porque as tabelas têm FORCE ROW LEVEL SECURITY: sem um tenant na
 * sessão não há como procurar o documento para descobrir de quem ele é. O id na URL não
 * autoriza nada — quem autentica é o segredo.
 *
 * O segredo é aceito no header ou em `?secret=`, porque é assim que os webhooks da conta
 * já estavam cadastrados. O header é melhor: a URL inteira fica gravada no log do nginx a
 * cada chamada, e o header não.
 *
 * A rota responde 200 mesmo quando o evento não interessa: a ZapSign reenvia o que não
 * recebeu 200, e reenvio vira evento repetido.
 */
@Public()
@Controller('public/zapsign')
@UseGuards(ThrottlerGuard)
export class ZapSignWebhookController {
  constructor(private readonly webhook: ZapSignWebhookService) {}

  @Post('webhook/:orgId')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async receive(
    @Param('orgId') orgId: string,
    @Body() body: ZapSignWebhookBody,
    @Headers('x-sgs-webhook-secret') secretHeader?: string,
    @Query('secret') secretQuery?: string,
  ): Promise<{ ok: boolean }> {
    await this.webhook.handle(orgId, body ?? {}, secretHeader || secretQuery || '');
    return { ok: true };
  }
}
