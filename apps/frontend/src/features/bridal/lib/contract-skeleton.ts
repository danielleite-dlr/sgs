import type { ContractSettingsData } from '../api/contracts.api';

/**
 * O modelo do contrato, montado na tela enquanto a prévia de verdade não pode existir.
 *
 * A prévia é um PDF que o backend gera criando o contrato numa transação e desfazendo —
 * por isso ela exige cliente e data do evento. Até lá o painel ficava com uma frase seca,
 * e quem está preenchendo não via o documento que está montando. Aqui o texto configurado
 * em Contratos › Configurações é mostrado com as variáveis do studio já trocadas e as
 * lacunas da contratante em branco, como no papel. Assim que houver cliente e data, o PDF
 * real toma o lugar disto.
 */
export function buildContractSkeleton(
  settings: ContractSettingsData | null | undefined,
  kind: 'noiva' | 'debutante' = 'noiva',
): string | null {
  if (!settings) return null;
  const { texts, studio } = settings;
  const vars: Record<string, string> = {
    tipo_cliente: kind === 'debutante' ? 'DEBUTANTE' : 'NOIVA',
    prazo_restante_dias: String(settings.balanceDueDaysBefore),
    prazo_desistencia_dias: String(settings.withdrawalNoticeDays),
    cidade_foro: studio.forumCity,
    uf_foro: studio.forumUf,
    studio_nome: studio.name,
    studio_cnpj: studio.cnpj,
    studio_endereco: studio.address,
    studio_representante: studio.representative,
    studio_representante_rg: studio.representativeRg,
  };
  const fill = (s: string): string =>
    s.replace(/\{\{(\w+)\}\}/g, (todo, nome: string) => vars[nome] ?? todo);

  // A tabela da contratante entra como lacuna: é o que o formulário está preenchendo.
  const ficha = [
    '**Contratante:**',
    '**Endereço:**　　**CEP:**',
    '**CPF:**　　**RG:**　　**E-mail:**',
    '**Celular 1:**　　**Celular 2:**　　**Celular 3:**',
    '**Data do evento:**　　**Horário:**',
  ].join('\n');

  return [texts.title, texts.intro, texts.parties, ficha, texts.trialNote, texts.clauses]
    .filter((t) => t && t.trim() !== '')
    .map(fill)
    .join('\n\n');
}
