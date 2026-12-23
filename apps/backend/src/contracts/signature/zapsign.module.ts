import { Module } from '@nestjs/common';
import { ZapSignClient } from './zapsign.client';

/**
 * O cliente da ZapSign vive sozinho porque dois módulos precisam dele: o de contratos
 * (que cadastra o webhook ao salvar o token) e o de aceite (que envia o documento).
 * Sem isso, um teria que importar o outro e nasceria um ciclo.
 */
@Module({
  providers: [ZapSignClient],
  exports: [ZapSignClient],
})
export class ZapSignModule {}
