import { Module } from '@nestjs/common';
import { AuthzModule } from '../../authz/authz.module';
import { DatabaseModule } from '../../database/database.module';
import { CommercialCoreModule } from '../commercial.module';
import { CommercialRemindersModule } from '../commercial-reminders.module';
import { CommercialExtensionApiService } from './extension-api.service';
import { CommercialExtensionController } from './extension.controller';
import { CommercialExtensionResolver } from './extension.resolver';
import { CommercialExtensionTokenService } from './extension-token.service';

/**
 * Extensão do WhatsApp Web. ThrottlerGuard usa o ThrottlerModule global (forRoot em
 * ContractAcceptanceModule); não registrar de novo aqui.
 */
@Module({
  imports: [DatabaseModule, AuthzModule, CommercialCoreModule, CommercialRemindersModule],
  controllers: [CommercialExtensionController],
  providers: [CommercialExtensionTokenService, CommercialExtensionApiService, CommercialExtensionResolver],
})
export class CommercialExtensionModule {}
