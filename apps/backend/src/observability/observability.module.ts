import { BullModule } from '@nestjs/bullmq';
import { Global, Module, type Provider } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module';
import { ClientErrorController } from './client-error.controller';
import { PlatformLogExceptionFilter } from './http-exception.filter';
import { PlatformLogApolloPlugin } from './platform-log.apollo-plugin';
import {
  PLATFORM_LOG_QUEUE,
  PlatformLogRetentionProcessor,
  PlatformLogRetentionScheduler,
} from './platform-log.retention';
import { PlatformLogService } from './platform-log.service';

/**
 * Quick 261209-log: observabilidade — captura das falhas e do acesso.
 *
 * Global porque o `PlatformLogService` é chamado de qualquer camada (auth,
 * resolvers, filtro HTTP) e não faz sentido importar em cada módulo.
 *
 * Scheduler e processor da retenção só entram quando
 * PLATFORM_LOG_RETENTION != 'false' — as suítes de integração desligam, como
 * fazem com os outros schedulers.
 */
const retentionOn = process.env.PLATFORM_LOG_RETENTION !== 'false';
const workerProviders: Provider[] = retentionOn
  ? [PlatformLogRetentionScheduler, PlatformLogRetentionProcessor]
  : [];
// A fila entra só com a retenção ligada: sem isso cada suíte de integração abria
// uma conexão Redis a mais por AppModule, sem nada para consumir.
const queueImports = retentionOn
  ? [BullModule.registerQueue({ name: PLATFORM_LOG_QUEUE })]
  : [];

@Global()
@Module({
  imports: [...queueImports, DatabaseModule],
  controllers: [ClientErrorController],
  providers: [
    PlatformLogService,
    PlatformLogApolloPlugin,
    { provide: APP_FILTER, useClass: PlatformLogExceptionFilter },
    ...workerProviders,
  ],
  exports: [PlatformLogService, PlatformLogApolloPlugin],
})
export class ObservabilityModule {}
