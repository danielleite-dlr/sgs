import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ContractAcceptanceService } from './contract-acceptance.service';
import { ContractsModule } from '../contracts.module';
import { ContractDocumentsResolver } from './contract-documents.resolver';
import { ContractModelService } from './contract-model.service';
import { ContractPdfService } from './contract-pdf.service';
import { ContractPreviewResolver } from './contract-preview.resolver';
import { PublicContractController } from './public-contract.controller';
import { ContractSignatureResolver } from '../signature/contract-signature.resolver';
import { ContractSignatureService } from '../signature/contract-signature.service';
import { ZapSignWebhookController } from '../signature/zapsign-webhook.controller';
import { ZapSignWebhookService } from '../signature/zapsign-webhook.service';
import { ZapSignModule } from '../signature/zapsign.module';

// Throttler NÃO é global: o ThrottlerGuard é aplicado só ao PublicContractController.
@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }]), ContractsModule, ZapSignModule],
  controllers: [PublicContractController, ZapSignWebhookController],
  providers: [
    ContractAcceptanceService,
    ContractPdfService,
    ContractModelService,
    ContractDocumentsResolver,
    ContractPreviewResolver,
    ContractSignatureService,
    ContractSignatureResolver,
    ZapSignWebhookService,
  ],
})
export class ContractAcceptanceModule {}
