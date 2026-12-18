import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { SiteLeadController } from './site-lead.controller';
import { SiteLeadService } from './site-lead.service';

/**
 * Quick 261218-frm: contato do site institucional.
 *
 * Não importa AuthzModule: não há organização nem permissão a conferir — a
 * tabela é de plataforma e a rota é pública. O ThrottlerModule é @Global e já
 * entra com forRoot em ContractAcceptanceModule; não chamar forRoot aqui.
 */
@Module({
  imports: [DatabaseModule],
  controllers: [SiteLeadController],
  providers: [SiteLeadService],
  exports: [SiteLeadService],
})
export class SiteLeadModule {}
