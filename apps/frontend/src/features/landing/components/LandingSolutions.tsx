import { BulletList, CARD, H3, SectionHead, WRAP } from './ui';

const SOLUTIONS = [
  {
    tag: 'Atendimento',
    title: 'Agenda e comanda',
    text: 'Marque, confirme e atenda sem trocar de tela. A comanda nasce do agendamento com os serviços já lançados.',
    items: [
      'Agenda por dia, semana ou profissional',
      'Bloqueios de intervalo, folga e feriado',
      'Sinal no agendamento, descontado na comanda',
      'Desconto com motivo e histórico',
    ],
  },
  {
    tag: 'Financeiro',
    title: 'Caixa, comissões e previsão',
    text: 'Saiba quanto entrou, quanto sai e quanto cada profissional tem a receber, sem planilha paralela.',
    items: [
      'Abertura e fechamento de caixa com diferenças',
      'Comissão automática por item da comanda',
      'Despesas fixas e entradas e saídas',
      'Previsão de caixa por semana',
    ],
  },
  {
    tag: 'Relacionamento',
    title: 'Clientes e comunicação',
    text: 'Tenha o histórico de cada cliente à mão e fale com ela no WhatsApp com a mensagem pronta.',
    items: [
      'Ficha com histórico, anamnese e aniversário',
      'Textos prontos para WhatsApp',
      'Campanhas de aniversário e retorno',
      'Avisos no celular da equipe',
    ],
  },
  {
    tag: 'Crescimento',
    title: 'Comercial e contratos',
    text: 'Acompanhe cada orçamento até virar cliente. Negócio ganho já vira cadastro e contrato.',
    items: [
      'Funil de vendas com etapas do seu studio',
      'Lembretes de retorno para cada lead',
      'Contrato com parcelas e assinatura digital',
      'Relatórios em Excel e PDF',
    ],
  },
];

export function LandingSolutions() {
  return (
    <section id="solucoes" className="pb-[clamp(56px,8vw,96px)]">
      <div className={WRAP}>
        <SectionHead overline="Soluções" title="Do primeiro contato ao fechamento do caixa" />
        <div className="grid gap-4 md:grid-cols-2">
          {SOLUTIONS.map((s) => (
            <article key={s.title} className={`${CARD} grid content-start gap-3.5 p-7`}>
              <span className="justify-self-start rounded-sm border border-primary-100 bg-primary-50 px-2 py-[3px] text-[0.72rem] font-semibold uppercase tracking-[0.05em] text-primary">
                {s.tag}
              </span>
              <h3 className={H3}>{s.title}</h3>
              <p className="text-neutral-600">{s.text}</p>
              <BulletList items={s.items} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
