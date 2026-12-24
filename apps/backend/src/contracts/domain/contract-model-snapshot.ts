import {
  buildSnapshot,
  type ContractKind,
  type ContractSnapshot,
  type SnapshotStudio,
  type SnapshotTexts,
} from './contract-snapshot';
import {
  CONTRACT_TEXT_SECTIONS,
  renderContractText,
  type ContractTextVariable,
  type ContractTexts,
} from './contract-texts';
import { estadoPorUf } from './estado-por-uf';

export interface ModelSnapshotInput {
  kind: ContractKind;
  /** YYYY-MM-DD no fuso da org: a data em que o modelo está sendo mostrado. */
  generatedOn: string;
  studio: SnapshotStudio;
  /** Textos das Configurações, ainda com as variáveis. */
  texts: ContractTexts;
  letterhead: { sha256: string; mimeType: string } | null;
  balanceDueDaysBefore: number;
  withdrawalNoticeDays: number;
}

/** Código no lugar do número do contrato, que ainda não existe. */
export const MODEL_CODE = 'MODELO';

/**
 * O contrato em branco, do jeito que ele sai no papel.
 *
 * O PDF da prévia exige cliente e data porque o backend o monta criando o contrato numa
 * transação e desfazendo (ver ContractsService.preview). Enquanto o formulário ainda não
 * tem esses dados, quem está preenchendo precisa ver o documento mesmo assim — então aqui
 * o snapshot é montado só com o que já se sabe: studio, textos e timbrado das
 * Configurações. A ficha da contratante, a data do evento, o orçamento e a parcela ficam
 * em branco, como as lacunas do papel. O renderizador é o mesmo do contrato de verdade,
 * então a troca pelo PDF real não muda a cara do documento.
 *
 * Função pura: nada de Prisma nem de Nest.
 */
export function buildModelSnapshot(input: ModelSnapshotInput): ContractSnapshot {
  const { studio } = input;
  const vars: Record<ContractTextVariable, string> = {
    tipo_cliente: input.kind.toUpperCase(),
    prazo_restante_dias: String(input.balanceDueDaysBefore),
    prazo_desistencia_dias: String(input.withdrawalNoticeDays),
    cidade_foro: studio.forumCity,
    uf_foro: estadoPorUf(studio.forumUf),
    studio_nome: studio.name,
    studio_cnpj: studio.cnpj,
    studio_endereco: studio.address,
    studio_representante: studio.representative,
    studio_representante_rg: studio.representativeRg,
  };
  const texts = {} as SnapshotTexts;
  for (const section of CONTRACT_TEXT_SECTIONS) {
    texts[section] = renderContractText(input.texts[section], vars);
  }

  return buildSnapshot({
    code: MODEL_CODE,
    kind: input.kind,
    generatedOn: input.generatedOn,
    studio: { ...studio },
    letterhead: input.letterhead ? { ...input.letterhead } : null,
    texts,
    contractor: {
      name: null,
      cpf: null,
      rg: null,
      address: null,
      postalCode: null,
      email: null,
      phone1: null,
      phone2: null,
      phone3: null,
    },
    debutanteName: input.kind === 'debutante' ? '' : null,
    // Sem data o layout imprime a lacuna (formatDateBR devolve '' fora do formato).
    event: {
      date: '',
      time: null,
      locationName: studio.name || null,
      serviceAddress: studio.address || null,
    },
    // Linha do pacote em branco: é o que o formulário vai preencher logo abaixo.
    package: { name: '', description: null },
    items: [],
    discount: { cents: 0, description: null },
    totalCents: 0,
    payment: {
      mode: 'sinal',
      installments: [{ seq: 1, dueDate: '', cents: 0 }],
      balanceDueDaysBefore: input.balanceDueDaysBefore,
    },
  });
}
