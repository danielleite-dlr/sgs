import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import { PlatformLogService } from './platform-log.service';

export const PLATFORM_LOG_QUEUE = 'platform-log-retention';
/** Log não é ledger (o audit_log é): passa de 90 dias e vai embora. */
export const PLATFORM_LOG_RETENTION_DAYS = 90;

/** Registra (idempotente) a limpeza diária, às 4h. */
@Injectable()
export class PlatformLogRetentionScheduler implements OnModuleInit {
  private readonly logger = new Logger(PlatformLogRetentionScheduler.name);

  constructor(@InjectQueue(PLATFORM_LOG_QUEUE) private readonly queue: Queue) {}

  async onModuleInit(): Promise<void> {
    await this.queue.upsertJobScheduler(
      'platform-log-purge',
      { pattern: '0 4 * * *' },
      { name: 'purge', opts: { removeOnComplete: true, removeOnFail: 100 } },
    );
    this.logger.log('Scheduler platform-log-purge registrado (0 4 * * *)');
  }
}

@Processor(PLATFORM_LOG_QUEUE)
export class PlatformLogRetentionProcessor extends WorkerHost {
  constructor(private readonly log: PlatformLogService) {
    super();
  }

  async process(): Promise<{ removed: number }> {
    const removed = await this.log.purgeOlderThan(PLATFORM_LOG_RETENTION_DAYS);
    return { removed };
  }
}
