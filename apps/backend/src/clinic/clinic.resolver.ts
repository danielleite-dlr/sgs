import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import {
  CurrentTenant,
  TenantContext,
} from '../authz/decorators/current-tenant.decorator';
import { RequireAccess } from '../authz/decorators/require-access.decorator';
import { RequirePermission } from '../authz/decorators/require-permission.decorator';
import { PERMISSIONS } from '../authz/permissions.catalog';
import {
  AnamnesisFormsService,
  type AnamnesisFormInputDto,
} from './anamnesis-forms.service';
import {
  AnamnesisResponsesService,
  type AnamnesisResponseInputDto,
} from './anamnesis-responses.service';
import {
  ClinicalRecordsService,
  type ClinicalRecordInputDto,
} from './clinical-records.service';
import {
  toClinicalRecordDto,
  toFormDto,
  toResponseDto,
} from './clinic-mappers';

/**
 * Fase 14 — Prontuário e Anamnese da clínica de estética.
 *
 * Porteiros: `prontuario` para o prontuário; `ANAMNESE` (fichas OU modelos)
 * para ler a anamnese, e `anamnese-modelos` para editar os modelos. Com o
 * módulo desligado, as permissões caem e a API para de responder (fase 13).
 */
@Resolver()
export class ClinicResolver {
  constructor(
    private readonly records: ClinicalRecordsService,
    private readonly forms: AnamnesisFormsService,
    private readonly responses: AnamnesisResponsesService,
  ) {}

  // ----- Prontuário -----

  @Query('clinicalRecords')
  @RequireAccess('prontuario')
  @RequirePermission(PERMISSIONS.CLINICAL_READ)
  async clinicalRecords(
    @CurrentTenant() tenant: TenantContext,
    @Args('clientId') clientId?: string,
    @Args('limit') limit?: number,
    @Args('offset') offset?: number,
  ) {
    const rows = await this.records.list(tenant.organizationId, {
      clientId,
      limit,
      offset,
    });
    return rows.map(toClinicalRecordDto);
  }

  @Query('clinicalRecord')
  @RequireAccess('prontuario')
  @RequirePermission(PERMISSIONS.CLINICAL_READ)
  async clinicalRecord(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
  ) {
    const row = await this.records.get(tenant.organizationId, id);
    return row ? toClinicalRecordDto(row) : null;
  }

  @Mutation('createClinicalRecord')
  @RequireAccess('prontuario')
  @RequirePermission(PERMISSIONS.CLINICAL_WRITE)
  async createClinicalRecord(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: ClinicalRecordInputDto,
  ) {
    const r = await this.records.create(
      tenant.organizationId,
      tenant.memberId,
      input,
    );
    return { record: r.record ? toClinicalRecordDto(r.record) : null, errors: r.errors };
  }

  @Mutation('updateClinicalRecord')
  @RequireAccess('prontuario')
  @RequirePermission(PERMISSIONS.CLINICAL_WRITE)
  async updateClinicalRecord(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
    @Args('input') input: ClinicalRecordInputDto,
  ) {
    const r = await this.records.update(tenant.organizationId, id, input);
    return { record: r.record ? toClinicalRecordDto(r.record) : null, errors: r.errors };
  }

  @Mutation('deleteClinicalRecord')
  @RequireAccess('prontuario')
  @RequirePermission(PERMISSIONS.CLINICAL_WRITE)
  async deleteClinicalRecord(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
  ) {
    const r = await this.records.remove(tenant.organizationId, id);
    return { record: r.record ? toClinicalRecordDto(r.record) : null, errors: r.errors };
  }

  // ----- Anamnese: modelos -----

  @Query('anamnesisForms')
  @RequireAccess('ANAMNESE')
  @RequirePermission(PERMISSIONS.ANAMNESIS_READ)
  async anamnesisForms(
    @CurrentTenant() tenant: TenantContext,
    @Args('includeInactive') includeInactive?: boolean,
  ) {
    const rows = await this.forms.list(tenant.organizationId, includeInactive);
    return rows.map(toFormDto);
  }

  @Query('anamnesisForm')
  @RequireAccess('ANAMNESE')
  @RequirePermission(PERMISSIONS.ANAMNESIS_READ)
  async anamnesisForm(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
  ) {
    const row = await this.forms.get(tenant.organizationId, id);
    return row ? toFormDto(row) : null;
  }

  @Mutation('createAnamnesisForm')
  @RequireAccess('anamnese-modelos')
  @RequirePermission(PERMISSIONS.ANAMNESIS_MANAGE)
  async createAnamnesisForm(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: AnamnesisFormInputDto,
  ) {
    const r = await this.forms.create(tenant.organizationId, tenant.memberId, input);
    return { form: r.form ? toFormDto(r.form) : null, errors: r.errors };
  }

  @Mutation('updateAnamnesisForm')
  @RequireAccess('anamnese-modelos')
  @RequirePermission(PERMISSIONS.ANAMNESIS_MANAGE)
  async updateAnamnesisForm(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
    @Args('input') input: AnamnesisFormInputDto,
  ) {
    const r = await this.forms.update(tenant.organizationId, id, input);
    return { form: r.form ? toFormDto(r.form) : null, errors: r.errors };
  }

  @Mutation('deleteAnamnesisForm')
  @RequireAccess('anamnese-modelos')
  @RequirePermission(PERMISSIONS.ANAMNESIS_MANAGE)
  async deleteAnamnesisForm(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
  ) {
    const r = await this.forms.remove(tenant.organizationId, id);
    return { form: r.form ? toFormDto(r.form) : null, errors: r.errors };
  }

  @Mutation('createSuggestedAnamnesisForm')
  @RequireAccess('anamnese-modelos')
  @RequirePermission(PERMISSIONS.ANAMNESIS_MANAGE)
  async createSuggestedAnamnesisForm(@CurrentTenant() tenant: TenantContext) {
    const r = await this.forms.createSuggested(
      tenant.organizationId,
      tenant.memberId,
    );
    return { form: r.form ? toFormDto(r.form) : null, errors: r.errors };
  }

  // ----- Anamnese: fichas -----

  @Query('anamnesisResponses')
  @RequireAccess('anamnese-fichas')
  @RequirePermission(PERMISSIONS.ANAMNESIS_READ)
  async anamnesisResponses(
    @CurrentTenant() tenant: TenantContext,
    @Args('clientId') clientId?: string,
    @Args('formId') formId?: string,
    @Args('limit') limit?: number,
    @Args('offset') offset?: number,
  ) {
    const rows = await this.responses.list(tenant.organizationId, {
      clientId,
      formId,
      limit,
      offset,
    });
    return rows.map(toResponseDto);
  }

  @Query('anamnesisResponse')
  @RequireAccess('anamnese-fichas')
  @RequirePermission(PERMISSIONS.ANAMNESIS_READ)
  async anamnesisResponse(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
  ) {
    const row = await this.responses.get(tenant.organizationId, id);
    return row ? toResponseDto(row) : null;
  }

  @Mutation('createAnamnesisResponse')
  @RequireAccess('anamnese-fichas')
  @RequirePermission(PERMISSIONS.ANAMNESIS_WRITE)
  async createAnamnesisResponse(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: AnamnesisResponseInputDto,
  ) {
    const r = await this.responses.create(
      tenant.organizationId,
      tenant.memberId,
      input,
    );
    return { response: r.response ? toResponseDto(r.response) : null, errors: r.errors };
  }

  @Mutation('updateAnamnesisResponse')
  @RequireAccess('anamnese-fichas')
  @RequirePermission(PERMISSIONS.ANAMNESIS_WRITE)
  async updateAnamnesisResponse(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
    @Args('input') input: AnamnesisResponseInputDto,
  ) {
    const r = await this.responses.update(tenant.organizationId, id, input);
    return { response: r.response ? toResponseDto(r.response) : null, errors: r.errors };
  }

  @Mutation('deleteAnamnesisResponse')
  @RequireAccess('anamnese-fichas')
  @RequirePermission(PERMISSIONS.ANAMNESIS_WRITE)
  async deleteAnamnesisResponse(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
  ) {
    const r = await this.responses.remove(tenant.organizationId, id);
    return { response: r.response ? toResponseDto(r.response) : null, errors: r.errors };
  }
}

/**
 * Fichas ligadas ao atendimento: campo resolvido à parte para a lista de
 * prontuários não pagar a consulta quando ninguém pede as fichas.
 */
@Resolver('ClinicalRecord')
export class ClinicalRecordFieldsResolver {
  constructor(private readonly responses: AnamnesisResponsesService) {}

  @ResolveField('anamnesisResponses')
  @RequireAccess('anamnese-fichas')
  @RequirePermission(PERMISSIONS.ANAMNESIS_READ)
  async anamnesisResponses(
    @CurrentTenant() tenant: TenantContext,
    @Parent() record: { id: string },
  ) {
    const rows = await this.responses.listByRecordIds(tenant.organizationId, [
      record.id,
    ]);
    return rows.map(toResponseDto);
  }
}
