import { Simbolo } from '@/components/ui';

/**
 * Tela de exemplo do sistema, acima da dobra. Dados fictícios, como no material
 * aprovado — a própria seção diz "Telas do sistema com dados de exemplo.".
 */

const KPIS = [
  { rotulo: 'ATENDIMENTOS HOJE', valor: '12', nota: '4 concluídos · 8 pendentes' },
  { rotulo: 'FATURADO HOJE', valor: 'R$ 2.340', nota: 'Comandas e contratos' },
  { rotulo: 'NOIVAS', valor: '6', nota: 'no mês · 2 nesta semana' },
  { rotulo: 'TICKET MÉDIO', valor: 'R$ 195', nota: 'Base: 12 comandas' },
];

const ATENDIMENTOS = [
  { hora: '15:00', cliente: 'Mariana Costa', servico: 'Maquiagem social', prof: 'Camila' },
  { hora: '16:00', cliente: 'Beatriz Alves', servico: 'Penteado madrinha', prof: 'Sarah' },
  { hora: '16:00', cliente: 'Fernanda Lima', servico: 'Escova', prof: 'Raquel M.' },
  { hora: '17:00', cliente: 'Paula Rocha', servico: 'Esmaltação gel', prof: 'Josy' },
];

const CONTRATOS = [
  { quando: 'CASAMENTO AMANHÃ', noiva: 'Juliana', quitacao: 100 },
  { quando: 'CASAMENTO EM 2 DIAS', noiva: 'Renata', quitacao: 40 },
  { quando: 'CASAMENTO EM 5 DIAS', noiva: 'Camila', quitacao: 100 },
];

const GRUPOS = ['MEU ESTABELECIMENTO', 'FINANCEIRO', 'EVENTOS', 'COMERCIAL'];

const LINHA = 'grid grid-cols-[56px_1.4fr_1.2fr_0.9fr_90px] items-center gap-2 border-t border-gb-line border-l-[3px] border-l-primary px-2 py-2.5';

export function PainelMock({
  alturaClasse = 'h-[300px] sm:h-[400px] lg:h-[560px]',
}: {
  /** Altura da janela, por breakpoint: no celular cabe menos tela. */
  alturaClasse?: string;
} = {}) {
  return (
    <div
      role="img"
      aria-label="Tela do Gestor Beauty"
      className="w-full overflow-hidden rounded-2xl border border-gb-line bg-white shadow-hero"
    >
      <div className="flex h-9 items-center gap-[7px] border-b border-gb-line bg-gb-wash px-4">
        <span className="size-[9px] rounded-full bg-gb-mock-dot" />
        <span className="size-[9px] rounded-full bg-gb-mock-dot" />
        <span className="size-[9px] rounded-full bg-gb-mock-dot" />
      </div>
      <div className={`overflow-hidden ${alturaClasse}`}>
        <div className="w-[1100px]">
          <div className="flex h-[560px]">
            <aside className="hidden w-[200px] shrink-0 flex-col border-r border-gb-line bg-white lg:flex">
              <div className="border-b border-gb-line p-4">
                <span className="flex items-center gap-1.5">
                  <Simbolo size={22} />
                  <span className="whitespace-nowrap font-display text-[15px] font-bold tracking-[-0.03em] text-gb-ink">
                    gestor<span className="font-normal text-primary">beauty</span>
                  </span>
                </span>
              </div>
              <div className="px-2.5 pb-1 pt-3 text-xs font-bold text-gb-ink">STUDIO BELLA</div>
              <div className="flex flex-col gap-0.5 px-2 py-1">
                <div className="flex items-center gap-2.5 rounded bg-gb-lilac px-3 py-[9px] text-[13px] font-semibold text-primary">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7E22CE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                    <path d="M4 19V9M10 19V5M16 19v-7M22 19H2" />
                  </svg>
                  Início
                </div>
                <div className="flex items-center gap-2.5 rounded px-3 py-[9px] text-[13px] text-gb-ink">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B6280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
                    <rect x="3" y="5" width="18" height="16" rx="3" />
                    <path d="M3 10h18M8 3v4M16 3v4" />
                  </svg>
                  Agenda
                </div>
                {GRUPOS.map((g) => (
                  <div
                    key={g}
                    className="flex justify-between px-3 pb-1 pt-3 text-[10px] font-semibold tracking-[0.08em] text-gb-subtle"
                  >
                    <span>{g}</span>
                    <span>›</span>
                  </div>
                ))}
              </div>
            </aside>
            <div className="flex min-w-0 flex-1 flex-col bg-gb-mock-bg">
              <div className="flex h-12 items-center justify-between border-b border-gb-line bg-white px-5">
                <span className="text-xs font-medium text-gb-ink">Sexta-feira, 18 de dezembro</span>
                <div className="flex items-center gap-3">
                  <span className="w-[200px] rounded border border-gb-line px-3 py-1.5 text-xs text-gb-subtle">
                    Buscar páginas
                  </span>
                  <span className="flex size-[26px] items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                    B
                  </span>
                </div>
              </div>
              <div className="flex-1 overflow-hidden px-6 py-[22px]">
                <div className="text-[11px] text-gb-subtle">Painel do dia</div>
                <div className="mb-4 font-display text-[26px] font-semibold text-gb-ink">Início</div>

                <div className="mb-3.5 flex rounded-lg border border-gb-line bg-white">
                  {KPIS.map((k, i) => (
                    <div
                      key={k.rotulo}
                      className={`flex-1 px-4 py-3.5 ${i > 0 ? 'border-l border-gb-line' : ''}`}
                    >
                      <div className="text-[10px] font-semibold tracking-[0.06em] text-gb-subtle">
                        {k.rotulo}
                      </div>
                      <div className="my-1 font-display text-[22px] font-semibold text-gb-ink">
                        {k.valor}
                      </div>
                      <div className="text-[11px] text-gb-subtle">{k.nota}</div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-3.5">
                  <div className="flex-[1.7] rounded-lg border border-gb-line bg-white p-4">
                    <div className="mb-2.5 flex justify-between">
                      <span className="text-sm font-semibold text-gb-ink">Próximos atendimentos</span>
                      <span className="text-xs font-semibold text-primary">Ver agenda</span>
                    </div>
                    {ATENDIMENTOS.map((a) => (
                      <div key={`${a.hora}-${a.cliente}`} className={LINHA}>
                        <div className="text-xs font-bold text-gb-ink">
                          {a.hora}
                          <div className="text-[10px] font-normal text-gb-subtle">60 min</div>
                        </div>
                        <div className="text-[13px] font-semibold text-gb-ink">{a.cliente}</div>
                        <div className="text-xs text-gb-subtle">{a.servico}</div>
                        <div className="text-xs text-gb-ink">{a.prof}</div>
                        <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-sm border border-gb-line bg-white px-2 py-[3px] text-[11px] font-semibold text-gb-ink">
                          <span className="size-1.5 rounded-full bg-primary" />
                          Agendado
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex-1 rounded-lg border border-gb-line bg-white p-4">
                    <div className="mb-2.5 text-sm font-semibold text-gb-ink">
                      Contratos de noivas próximos
                    </div>
                    <div className="flex flex-col gap-2">
                      {CONTRATOS.map((c) => (
                        <div key={c.noiva} className="flex flex-col gap-1 rounded bg-gb-wash px-3 py-2.5">
                          <div className="text-[10px] font-semibold tracking-[0.06em] text-gb-subtle">
                            {c.quando}
                          </div>
                          <div className="text-sm font-semibold text-gb-ink">{c.noiva}</div>
                          <div className="text-[11px] text-gb-ink">Quitação: {c.quitacao}%</div>
                          <div className="h-1 rounded bg-gb-mock-bar">
                            <div
                              className="h-1 rounded bg-gb-ink"
                              style={{ width: `${c.quitacao}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
