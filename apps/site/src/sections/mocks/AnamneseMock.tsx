import { Tela } from '@/components/Slide';

/** Ficha de anamnese da cliente. Dados fictícios. */

const ABAS = ['Dados', 'Histórico', 'Anamnese'];

const PERGUNTAS = [
  { pergunta: 'Tem alergia a algum produto ou cosmético?', resposta: 'Sim', obs: 'Amônia e alguns esmaltes em gel' },
  { pergunta: 'Está grávida ou amamentando?', resposta: 'Não', obs: '' },
  { pergunta: 'Usa ácidos ou medicamentos na pele?', resposta: 'Sim', obs: 'Ácido retinoico (uso noturno)' },
  { pergunta: 'Fez química no cabelo nos últimos 30 dias?', resposta: 'Não', obs: '' },
  { pergunta: 'Tem sensibilidade no couro cabeludo?', resposta: 'Não', obs: '' },
];

const COLS = 'grid grid-cols-[2fr_0.7fr_1.6fr] items-center gap-2 px-3';

export function AnamneseMock() {
  return (
    <Tela altura={470} largura={760}>
      <div className="bg-gb-mock-bg p-5">
        <div className="text-[11px] text-gb-subtle">Clientes › Mariana Costa</div>

        <div className="mb-3 mt-2 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full bg-gb-lilac text-xs font-bold text-primary">
              MC
            </span>
            <div>
              <div className="font-display text-lg font-semibold text-gb-ink">Mariana Costa</div>
              <div className="text-[11px] text-gb-subtle">Cliente desde março · 14 atendimentos</div>
            </div>
          </div>
          <span className="rounded-sm border border-gb-line bg-white px-2 py-1 text-[11px] font-semibold text-gb-subtle">
            Acesso restrito · LGPD
          </span>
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

        <div className="mb-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[13px] font-semibold text-[#DC2626]">
          Atenção: alergia a amônia. Confira antes de coloração ou esmaltação.
        </div>

        <div className="rounded-md border border-gb-line bg-white">
          <div className={`${COLS} border-b border-gb-line py-2 text-[10px] font-semibold tracking-[0.06em] text-gb-subtle`}>
            <span>PERGUNTA</span>
            <span>RESPOSTA</span>
            <span>OBSERVAÇÃO</span>
          </div>
          {PERGUNTAS.map((p, i) => (
            <div key={p.pergunta} className={`${COLS} py-2.5 ${i > 0 ? 'border-t border-gb-line' : ''}`}>
              <span className="text-xs text-gb-ink">{p.pergunta}</span>
              <span
                className={`text-xs font-semibold ${p.resposta === 'Sim' ? 'text-[#DC2626]' : 'text-gb-body'}`}
              >
                {p.resposta}
              </span>
              <span className="text-xs text-gb-subtle">{p.obs}</span>
            </div>
          ))}
        </div>
      </div>
    </Tela>
  );
}
