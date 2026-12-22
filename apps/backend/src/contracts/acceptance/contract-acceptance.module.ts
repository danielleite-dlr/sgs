import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ContractAcceptanceService } from './contract-acceptance.service';
import { ContractsModule } from '../contracts.module';
import { ContractDocumentsResolver } from './contract-documents.resolver';
import { ContractPdfService } from './contract-pdf.service';
import { ContractPreviewResolver } from './contract-preview.resolver';
import { PublicContractController } from './public-contract.controller';
import { ContractSignatureResolver } from '../signature/contract-signature.resolver';
import { ContractSignatureService } from '../signature/contract-signature.service';
import { ZapSignClient } from '../signature/zapsign.client';
import { ZapSignWebhookController } from '../signature/zapsign-webhook.controller';
import { ZapSignWebhookService } from '../signature/zapsign-webhook.service';

// Throttler NÃO é global: o ThrottlerGuard é aplicado só ao PublicContractController.
@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }]), ContractsModule],
  controllers: [PublicContractController, ZapSignWebhookController],
  providers: [
    ContractAcceptanceService,
    ContractPdfService,
    ContractDocumentsResolver,
    ContractPreviewResolver,
    ZapSignClient,
    ContractSignatureService,
    ContractSignatureResolver,
    ZapSignWebhookService,
  ],
})
export class ContractAcceptanceModule {}
