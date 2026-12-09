import { adminPrisma } from './setup';
import {
  createPhase10World,
  destroyPhase10World,
  gqlAs,
  setOverrideRow,
  type Phase10World,
} from './helpers/phase10-fixtures';
import { clearOrgOverrides, setOrgModulesOff } from './helpers/phase13-fixtures';

/**
 * Fase 14 — Clínica de estética: prontuário e anamnese.
 *
 * Cobre o que precisa valer de ponta a ponta: o guard por módulo (desligar
 * esconde a API e não apaga dado), o isolamento por tenant, as obrigatórias da
 * ficha e os snapshots que preservam a ficha quando o modelo muda.
 */

const CREATE_RECORD = `mutation($i: ClinicalRecordInput!) {
  createClinicalRecord(input: $i) {
    record { id clientName procedureName notes professionalName performedAt }
    errors { code message field }
  }
}`;
const RECORDS = `query($c: ID) { clinicalRecords(clientId: $c) { id procedureName clientName } }`;
const DELETE_RECORD = `mutation($id: ID!) {
  deleteClinicalRecord(id: $id) { record { id } errors { code message } }
}`;

const CREATE_FORM = `mutation($i: AnamnesisFormInput!) {
  createAnamnesisForm(input: $i) {
    form { id name questionCount responseCount questions { id label kind required options position } }
    errors { code message field }
  }
}`;
const UPDATE_FORM = `mutation($id: ID!, $i: AnamnesisFormInput!) {
  updateAnamnesisForm(id: $id, input: $i) {
    form { id name questions { id label kind position } }
    errors { code message field }
  }
}`;
const FORMS = `query { anamnesisForms(includeInactive: true) { id name active questionCount } }`;
const SUGGESTED = `mutation {
  createSuggestedAnamnesisForm { form { id name questionCount } errors { code message } }
}`;

const CREATE_RESPONSE = `mutation($i: AnamnesisResponseInput!) {
  createAnamnesisResponse(input: $i) {
    response {
      id formName clientName filledByName
      answers { questionId label kind display textValue booleanValue optionValues }
    }
    errors { code message field }
  }
}`;
const RESPONSES = `query($c: ID) {
  anamnesisResponses(clientId: $c) { id formName answers { label display } }
}`;

type GqlErrors = { message: string; extensions?: Record<string, unknown> }[];
type GqlRes = { errors?: GqlErrors; data?: Record<string, never> };

function expectModuleDisabled(res: GqlRes): void {
  const e = res.errors?.[0];
  expect(e?.extensions?.code).toBe('ACCESS_DENIED');
  expect(e?.extensions?.reason).toBe('MODULE_DISABLED');
}

describe('14 — clínica de estética (prontuário e anamnese)', () => {
  let w: Phase10World;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let asAdmin: (q: string, v?: Record<string, unknown>) => Promise<any>;

  beforeAll(async () => {
    w = await createPhase10World('p14c');
    asAdmin = gqlAs(w, w.tokens.admin);
    // Os módulos da clínica vêm do grupo "Clínica de estética"; o mundo de
    // teste nasce no Studio de noivas, então ligamos por exceção da empresa.
    await adminPrisma.$executeRawUnsafe(
      `INSERT INTO organization_module_overrides (organization_id, module_id, enabled)
       VALUES ('${w.orgId}'::uuid, 'prontuario', true), ('${w.orgId}'::uuid, 'anamnese', true)
       ON CONFLICT (organization_id, module_id) DO UPDATE SET enabled = true`,
    );
  });

  afterAll(async () => {
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM anamnesis_answers WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM anamnesis_responses WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM anamnesis_questions WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM anamnesis_forms WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM clinical_records WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await clearOrgOverrides(w.orgId);
    await destroyPhase10World(w);
  });

  // ----- Prontuário -----

  it('registra e lista o prontuário da cliente, com profissional e evolução', async () => {
    const r = await asAdmin(CREATE_RECORD, {
      i: {
        clientId: w.clientId,
        professionalMemberId: w.members.proA,
        procedureName: 'Limpeza de pele profunda',
        notes: 'Pele reativa na zona T; retorno em 30 dias.',
        performedAt: '2026-12-01T12:00:00.000Z',
      },
    });
    expect(r.errors).toBeUndefined();
    expect(r.data.createClinicalRecord.errors).toEqual([]);
    const record = r.data.createClinicalRecord.record;
    expect(record.procedureName).toBe('Limpeza de pele profunda');
    expect(record.professionalName).toBeTruthy();

    const list = await asAdmin(RECORDS, { c: w.clientId });
    expect(list.data.clinicalRecords.map((x: { id: string }) => x.id)).toContain(
      record.id,
    );
  });

  it('procedimento curto volta como erro de campo, sem gravar', async () => {
    const r = await asAdmin(CREATE_RECORD, {
      i: { clientId: w.clientId, procedureName: 'a' },
    });
    expect(r.data.createClinicalRecord.record).toBeNull();
    expect(r.data.createClinicalRecord.errors[0]).toMatchObject({
      code: 'INVALID_PROCEDURE',
      field: 'procedureName',
    });
  });

  it('cliente de outra empresa não entra no prontuário (RLS + checagem de campo)', async () => {
    const other = await adminPrisma.client.create({
      data: { organizationId: w.otherOrgId, fullName: 'p14c cliente de fora' },
      select: { id: true },
    });
    try {
      const r = await asAdmin(CREATE_RECORD, {
        i: { clientId: other.id, procedureName: 'Peeling' },
      });
      expect(r.data.createClinicalRecord.record).toBeNull();
      expect(r.data.createClinicalRecord.errors[0].code).toBe('CLIENT_NOT_FOUND');
      // E nada foi gravado para a outra empresa.
      expect(
        await adminPrisma.clinicalRecord.count({
          where: { organizationId: w.otherOrgId },
        }),
      ).toBe(0);
    } finally {
      await adminPrisma.client.delete({ where: { id: other.id } });
    }
  });

  it('excluir é lógico: sai da lista e a linha continua no banco', async () => {
    const created = await asAdmin(CREATE_RECORD, {
      i: { clientId: w.clientId, procedureName: 'Drenagem linfática' },
    });
    const id = created.data.createClinicalRecord.record.id;

    const del = await asAdmin(DELETE_RECORD, { id });
    expect(del.data.deleteClinicalRecord.errors).toEqual([]);

    const list = await asAdmin(RECORDS, { c: w.clientId });
    expect(list.data.clinicalRecords.map((x: { id: string }) => x.id)).not.toContain(id);

    const row = await adminPrisma.clinicalRecord.findUnique({ where: { id } });
    expect(row?.deletedAt).not.toBeNull();
  });

  // ----- Anamnese -----

  it('modelo configurável: cria com perguntas de vários tipos, na ordem enviada', async () => {
    const r = await asAdmin(CREATE_FORM, {
      i: {
        name: 'p14c Anamnese facial',
        description: 'Avaliação inicial',
        questions: [
          { label: 'Tem alergia?', kind: 'boolean', required: true },
          { label: 'Qual?', kind: 'text' },
          {
            label: 'Condições',
            kind: 'multi_choice',
            options: ['Diabetes', 'Hipertensão', 'Nenhuma'],
          },
        ],
      },
    });
    expect(r.data.createAnamnesisForm.errors).toEqual([]);
    const form = r.data.createAnamnesisForm.form;
    expect(form.questionCount).toBe(3);
    expect(form.responseCount).toBe(0);
    expect(form.questions.map((q: { label: string }) => q.label)).toEqual([
      'Tem alergia?',
      'Qual?',
      'Condições',
    ]);
    expect(form.questions[0].required).toBe(true);
    expect(form.questions[2].options).toEqual(['Diabetes', 'Hipertensão', 'Nenhuma']);
  });

  it('escolha com menos de 2 opções é recusada no campo da pergunta', async () => {
    const r = await asAdmin(CREATE_FORM, {
      i: {
        name: 'p14c modelo ruim',
        questions: [{ label: 'Fototipo', kind: 'single_choice', options: ['I'] }],
      },
    });
    expect(r.data.createAnamnesisForm.form).toBeNull();
    expect(r.data.createAnamnesisForm.errors[0]).toMatchObject({
      code: 'INVALID_OPTIONS',
      field: 'questions.0.options',
    });
  });

  it('nome repetido de modelo é recusado', async () => {
    const i = {
      name: 'p14c duplicado',
      questions: [{ label: 'Pergunta', kind: 'text' }],
    };
    expect((await asAdmin(CREATE_FORM, { i })).data.createAnamnesisForm.errors).toEqual(
      [],
    );
    const again = await asAdmin(CREATE_FORM, {
      i: { ...i, name: 'P14C DUPLICADO' },
    });
    expect(again.data.createAnamnesisForm.errors[0].code).toBe('NAME_TAKEN');
  });

  it('modelo sugerido já vem com perguntas para a clínica editar', async () => {
    const r = await asAdmin(SUGGESTED);
    expect(r.data.createSuggestedAnamnesisForm.errors).toEqual([]);
    expect(
      r.data.createSuggestedAnamnesisForm.form.questionCount,
    ).toBeGreaterThanOrEqual(5);
    // Duas vezes seguidas não quebra o nome único.
    const again = await asAdmin(SUGGESTED);
    expect(again.data.createSuggestedAnamnesisForm.errors).toEqual([]);
  });

  it('ficha: obrigatória em branco é cobrada citando a pergunta', async () => {
    const form = (
      await asAdmin(CREATE_FORM, {
        i: {
          name: 'p14c obrigatoria',
          questions: [{ label: 'Está grávida?', kind: 'boolean', required: true }],
        },
      })
    ).data.createAnamnesisForm.form;

    const r = await asAdmin(CREATE_RESPONSE, {
      i: { formId: form.id, clientId: w.clientId, answers: [] },
    });
    expect(r.data.createAnamnesisResponse.response).toBeNull();
    expect(r.data.createAnamnesisResponse.errors[0]).toMatchObject({
      code: 'ANSWER_REQUIRED',
    });
    expect(r.data.createAnamnesisResponse.errors[0].message).toContain('Está grávida?');
  });

  it('ficha: opção fora do modelo é recusada', async () => {
    const form = (
      await asAdmin(CREATE_FORM, {
        i: {
          name: 'p14c escolha',
          questions: [
            { label: 'Fototipo', kind: 'single_choice', options: ['I', 'II', 'III'] },
          ],
        },
      })
    ).data.createAnamnesisForm.form;

    const r = await asAdmin(CREATE_RESPONSE, {
      i: {
        formId: form.id,
        clientId: w.clientId,
        answers: [{ questionId: form.questions[0].id, optionValues: ['IV'] }],
      },
    });
    expect(r.data.createAnamnesisResponse.response).toBeNull();
    expect(r.data.createAnamnesisResponse.errors[0].code).toBe('INVALID_OPTION');
  });

  it('ficha preenchida guarda enunciado e resposta formatada; editar o modelo não a reescreve', async () => {
    const form = (
      await asAdmin(CREATE_FORM, {
        i: {
          name: 'p14c snapshot',
          questions: [
            { label: 'Tem alergia?', kind: 'boolean', required: true },
            { label: 'Condições', kind: 'multi_choice', options: ['Diabetes', 'Nenhuma'] },
          ],
        },
      })
    ).data.createAnamnesisForm.form;
    const [qAlergia, qCond] = form.questions;

    const filled = await asAdmin(CREATE_RESPONSE, {
      i: {
        formId: form.id,
        clientId: w.clientId,
        answers: [
          { questionId: qAlergia.id, booleanValue: true },
          { questionId: qCond.id, optionValues: ['Diabetes'] },
        ],
      },
    });
    expect(filled.data.createAnamnesisResponse.errors).toEqual([]);
    const response = filled.data.createAnamnesisResponse.response;
    expect(response.formName).toBe('p14c snapshot');
    expect(response.filledByName).toBeTruthy();
    expect(response.answers[0]).toMatchObject({ label: 'Tem alergia?', display: 'Sim' });
    expect(response.answers[1].display).toBe('Diabetes');

    // A clínica reescreve a pergunta e remove a outra.
    const upd = await asAdmin(UPDATE_FORM, {
      id: form.id,
      i: {
        name: 'p14c snapshot',
        questions: [{ id: qAlergia.id, label: 'Possui alguma alergia?', kind: 'boolean' }],
      },
    });
    expect(upd.data.updateAnamnesisForm.errors).toEqual([]);
    expect(upd.data.updateAnamnesisForm.form.questions).toHaveLength(1);

    // A ficha antiga continua com o que a cliente respondeu.
    const list = await asAdmin(RESPONSES, { c: w.clientId });
    const same = list.data.anamnesisResponses.find(
      (x: { id: string }) => x.id === response.id,
    );
    expect(same.answers.map((a: { label: string }) => a.label)).toEqual([
      'Tem alergia?',
      'Condições',
    ]);
    expect(same.answers[1].display).toBe('Diabetes');

    // A pergunta removida solta o vínculo, sem apagar a resposta.
    const orphan = await adminPrisma.anamnesisAnswer.findFirst({
      where: { responseId: response.id, labelSnapshot: 'Condições' },
    });
    expect(orphan?.questionId).toBeNull();
  });

  // ----- Módulos e permissões -----

  it('trocar todas as perguntas do modelo não deixa pergunta órfã', async () => {
    const form = (
      await asAdmin(CREATE_FORM, {
        i: {
          name: 'p14c troca total',
          questions: [
            { label: 'Antiga 1', kind: 'text' },
            { label: 'Antiga 2', kind: 'text' },
          ],
        },
      })
    ).data.createAnamnesisForm.form;

    const upd = await asAdmin(UPDATE_FORM, {
      id: form.id,
      i: {
        name: 'p14c troca total',
        // Nenhuma pergunta com id: todas as antigas saem.
        questions: [
          { label: 'Nova 1', kind: 'boolean' },
          { label: 'Nova 2', kind: 'text' },
        ],
      },
    });
    expect(upd.data.updateAnamnesisForm.errors).toEqual([]);
    expect(
      upd.data.updateAnamnesisForm.form.questions.map((q: { label: string }) => q.label),
    ).toEqual(['Nova 1', 'Nova 2']);
    expect(
      await adminPrisma.anamnesisQuestion.count({ where: { formId: form.id } }),
    ).toBe(2);
  });

  it('módulo Prontuário desligado recusa a API e não apaga dado', async () => {
    const before = await adminPrisma.clinicalRecord.count({
      where: { organizationId: w.orgId, deletedAt: null },
    });
    expect(before).toBeGreaterThan(0);

    await setOrgModulesOff(w.orgId, ['prontuario']);
    expectModuleDisabled(await asAdmin(RECORDS, { c: w.clientId }));
    // Anamnese depende de Prontuário (D-07): cai junto.
    expectModuleDisabled(await asAdmin(FORMS));

    expect(
      await adminPrisma.clinicalRecord.count({
        where: { organizationId: w.orgId, deletedAt: null },
      }),
    ).toBe(before);

    await adminPrisma.$executeRawUnsafe(
      `INSERT INTO organization_module_overrides (organization_id, module_id, enabled)
       VALUES ('${w.orgId}'::uuid, 'prontuario', true), ('${w.orgId}'::uuid, 'anamnese', true)
       ON CONFLICT (organization_id, module_id) DO UPDATE SET enabled = true`,
    );
    expect((await asAdmin(RECORDS, { c: w.clientId })).errors).toBeUndefined();
  });

  it('módulo Anamnese desligado deixa o prontuário de pé', async () => {
    await adminPrisma.$executeRawUnsafe(
      `INSERT INTO organization_module_overrides (organization_id, module_id, enabled)
       VALUES ('${w.orgId}'::uuid, 'anamnese', false)
       ON CONFLICT (organization_id, module_id) DO UPDATE SET enabled = false`,
    );
    expectModuleDisabled(await asAdmin(FORMS));
    expect((await asAdmin(RECORDS, { c: w.clientId })).errors).toBeUndefined();

    await adminPrisma.$executeRawUnsafe(
      `INSERT INTO organization_module_overrides (organization_id, module_id, enabled)
       VALUES ('${w.orgId}'::uuid, 'anamnese', true)
       ON CONFLICT (organization_id, module_id) DO UPDATE SET enabled = true`,
    );
  });

  it('atendente não tem acesso a dado de saúde', async () => {
    const asAttendant = gqlAs(w, w.tokens.attendant);
    const r = await asAttendant(RECORDS, { c: w.clientId });
    expect(r.errors?.[0]?.extensions?.code).toBe('ACCESS_DENIED');
  });

  it('profissional registra a evolução, mas não edita os modelos', async () => {
    const asPro = gqlAs(w, w.tokens.proA);
    const ok = await asPro(CREATE_RECORD, {
      i: { clientId: w.clientId, procedureName: 'Massagem modeladora' },
    });
    expect(ok.errors).toBeUndefined();
    expect(ok.data.createClinicalRecord.errors).toEqual([]);

    const denied = await asPro(CREATE_FORM, {
      i: { name: 'p14c pro', questions: [{ label: 'Pergunta', kind: 'text' }] },
    });
    expect(denied.errors?.[0]?.extensions?.code).toBe('ACCESS_DENIED');
  });

  it('tirar o item Prontuário da pessoa fecha a tela para ela', async () => {
    await setOverrideRow(w, w.members.proA, 'prontuario', false);
    const asPro = gqlAs(w, w.tokens.proA);
    const r = await asPro(RECORDS, { c: w.clientId });
    expect(r.errors?.[0]?.extensions?.code).toBe('ACCESS_DENIED');
    await setOverrideRow(w, w.members.proA, 'prontuario', true);
  });
});
