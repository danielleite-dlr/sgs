import { Tela } from '@/components/Slide';

/** Agenda do dia do evento, montada pela IA. Dados fictícios. */

const LINHAS = [
  { pessoa: 'Lais Silva', servico: 'Penteado madrinha', prof: 'Sarah', horario: '08:30–10:00', status: 'agendado' },
  { pessoa: 'Maria (noiva)', servico: 'Massagem', prof: 'A definir', horario: '10:00–11:00', status: 'contrato' },
  { pessoa: 'Josefa Fernandes', servico: 'Penteado madrinha', prof: 'Jessica R.', horario: '10:00–11:00', status: 'agendado' },
  { pessoa: 'Luana Meira', servico: 'Maquiagem madrinha', prof: 'Camila', horario: '11:00–12:00', status: 'agendado' },
  { pessoa: 'Maria (noiva)', servico: 'Maquiagem noiva', prof: 'Camila', horario: '12:00–13:30', status: 'contrato' },
  { pessoa: 'Maria (noiva)', servico: 'Penteado noiva', prof: 'Jessica R.', horario: '13:00–14:30', status: 'contrato' },
] as const;

const ABAS = ['Pessoas', 'Cronograma do dia', 'Agenda do evento'];
const COLS = 'grid grid-cols-[1.3fr_1.2fr_1fr_0.9fr_1.1fr] items-center gap-2 px-3';

export function NoivasMock() {
  return (
    <Tela altura={470} largura={820}>
      <div className="bg-gb-mock-bg p-5">
        <div className="text-[11px] text-gb-subtle">Noivas › Noiva Maria</div>
        <div className="mb-3 mt-1 flex items-center justify-between">
          <div className="font-display text-[22px] font-semibold text-gb-ink">Noiva Maria</div>
          <span className="text-xs font-semibold text-primary">Ver contrato CT-2027-023</span>
        </div>

        <div className="mb-3 flex gap-2">
          {ABAS.map((aba, i) => (
            <span
              key={aba}
              className={
                i === ABAS.length - 1
                  ? 'rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-white'
                  : 'rounded-sm border border-gb-line bg-white px-3 py-1.5 text-xs text-gb-ink'
              }
            >
              {aba}
            </span>
          ))}
        </div>

        <div className="rounded-md border border-gb-line bg-white">
          <div className="flex items-center justify-between border-b border-gb-line px-3 py-2.5">
            <span className="text-[13px] font-semibold text-gb-ink">
              17 atendimentos na agenda do evento
            </span>
            <span className="rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-white">
              ↻ Refazer agenda com IA
            </span>
          </div>
          <div className={`${COLS} border-b border-gb-line py-2 text-[10px] font-semibold tracking-[0.06em] text-gb-subtle`}>
            <span>PESSOA</span>
            <span>SERVIÇO</span>
            <span>PROFISSIONAL</span>
            <span>HORÁRIO</span>
            <span>STATUS</span>
          </div>
          {LINHAS.map((l, i) => (
            <div key={`${l.pessoa}-${l.servico}`} className={`${COLS} py-2.5 ${i > 0 ? 'border-t border-gb-line' : ''}`}>
              <span className="text-xs font-semibold text-gb-ink">{l.pessoa}</span>
              <span className="text-xs text-gb-body">{l.servico}</span>
              <span className="text-xs text-gb-body">{l.prof}</span>
              <span className="text-xs text-gb-ink">{l.horario}</span>
              {l.status === 'agendado' ? (
                <span className="inline-flex w-fit items-center gap-[5px] whitespace-nowrap rounded-sm border border-gb-line bg-white px-2 py-[3px] text-[11px] font-semibold text-gb-ink">
                  <span className="size-1.5 rounded-full bg-primary" />
                  agendado
                </span>
              ) : (
                <span className="inline-flex w-fit items-center whitespace-nowrap rounded-sm bg-gb-lilac px-2 py-[3px] text-[11px] font-semibold text-primary">
                  Coberto pelo contrato
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </Tela>
  );
}
