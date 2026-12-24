import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../../database/tenant-context.service';
import { localDate } from '../contract-serialize';
import { loadLetterheadTx } from '../contract-letterhead.service';
import { loadEffectiveSettings } from '../contract-settings.service';
import { buildModelSnapshot } from '../domain/contract-model-snapshot';
import type { ContractKind, ContractSnapshot } from '../domain/contract-snapshot';

export interface ContractModelResult {
  snapshot: ContractSnapshot;
  letterhead: Buffer | null;
  orgName: string;
}

/**
 * O contrato em branco, pronto para o renderizador do PDF.
 *
 * Diferente da prévia (ContractsService.preview), que cria o contrato numa transação e
 * desfaz, aqui não há contrato nenhum: só leitura das Configurações e do papel timbrado.
 */
@Injectable()
export class ContractModelService {
  constructor(private readonly tenant: TenantContextService) {}

  async build(orgId: string, kind: ContractKind): Promise<ContractModelResult> {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const settings = await loadEffectiveSettings(tx, orgId);
      const org = await tx.organization.findUnique({
        where: { id: orgId },
        select: { tradeName: true, timezone: true },
      });
      const letterhead = settings.letterhead
        ? ((await loadLetterheadTx(tx, settings.letterhead.sha256))?.data ?? null)
        : null;
      const snapshot = buildModelSnapshot({
        kind,
        generatedOn: localDate(new Date(), org?.timezone ?? 'America/Sao_Paulo'),
        studio: settings.studio,
        texts: settings.texts,
        letterhead: settings.letterhead
          ? { sha256: settings.letterhead.sha256, mimeType: settings.letterhead.mimeType }
          : null,
        balanceDueDaysBefore: settings.balanceDueDaysBefore,
        withdrawalNoticeDays: settings.withdrawalNoticeDays,
      });
      return { snapshot, letterhead, orgName: org?.tradeName ?? '' };
    });
  }
}
