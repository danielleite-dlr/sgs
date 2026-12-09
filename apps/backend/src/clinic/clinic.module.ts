import { Module } from '@nestjs/common';
import { AuthzModule } from '../authz/authz.module';
import { DatabaseModule } from '../database/database.module';
import { AnamnesisFormsService } from './anamnesis-forms.service';
import { AnamnesisResponsesService } from './anamnesis-responses.service';
import { ClinicalRecordsService } from './clinical-records.service';
import { ClinicResolver, ClinicalRecordFieldsResolver } from './clinic.resolver';

/** Fase 14 — Clínica de estética: prontuário e anamnese. */
@Module({
  imports: [DatabaseModule, AuthzModule],
  providers: [
    ClinicalRecordsService,
    AnamnesisFormsService,
    AnamnesisResponsesService,
    ClinicResolver,
    ClinicalRecordFieldsResolver,
  ],
  exports: [ClinicalRecordsService],
})
export class ClinicModule {}
