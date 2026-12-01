import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../../auth/decorators/public.decorator';
import { CommercialExtensionApiService } from './extension-api.service';
import { tokenFromHeaders } from './extension-token';
import { CommercialExtensionTokenService } from './extension-token.service';

type Hdrs = Record<string, unknown>;
const obj = (b: unknown): Record<string, unknown> =>
  b && typeof b === 'object' ? (b as Record<string, unknown>) : {};

/**
 * API da extensão do WhatsApp Web. Fica em /public/ porque o nginx já encaminha esse prefixo
 * ao backend; o @Public() só tira o guard de JWT (GraphQL). Toda rota exige o token da
 * extensão e roda como o membro dono dele (RLS + acesso efetivo + visibilidade).
 * A extensão chama do service worker com host_permissions: não precisa de CORS.
 */
@Public()
@Controller('public/whatsapp-ext')
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 120, ttl: 60_000 } })
export class CommercialExtensionController {
  constructor(
    private readonly tokens: CommercialExtensionTokenService,
    private readonly api: CommercialExtensionApiService,
  ) {}

  private caller(h: Hdrs) {
    return this.tokens.authenticate(tokenFromHeaders(h));
  }

  @Get('ping')
  @Header('Cache-Control', 'no-store')
  async ping(@Headers() h: Hdrs) {
    const c = await this.caller(h);
    return { ok: true, displayName: c.displayName, canWrite: c.canWrite };
  }

  @Get('lookup')
  @Header('Cache-Control', 'no-store')
  async lookup(@Headers() h: Hdrs, @Query() q: Record<string, unknown>) {
    return this.api.lookup(await this.caller(h), q);
  }

  @Post('leads')
  @HttpCode(201)
  async createLead(@Headers() h: Hdrs, @Body() body: unknown) {
    return this.api.createLead(await this.caller(h), obj(body));
  }

  @Patch('leads/:id/phone')
  async updatePhone(@Headers() h: Hdrs, @Param('id') id: string, @Body() body: unknown) {
    return this.api.updatePhone(await this.caller(h), id, obj(body));
  }

  @Patch('deals/:id')
  async updateDeal(@Headers() h: Hdrs, @Param('id') id: string, @Body() body: unknown) {
    return this.api.updateDeal(await this.caller(h), id, obj(body));
  }

  @Post('interactions')
  @HttpCode(201)
  async logInteraction(@Headers() h: Hdrs, @Body() body: unknown) {
    return this.api.logInteraction(await this.caller(h), obj(body));
  }

  @Post('reminders/:id/complete')
  @HttpCode(200)
  async completeReminder(@Headers() h: Hdrs, @Param('id') id: string) {
    return this.api.completeReminder(await this.caller(h), id);
  }
}
