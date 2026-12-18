import { WRAP } from '@/components/ui';

/**
 * Espaço reservado dos depoimentos. Fica à vista, com borda tracejada, até existirem
 * falas reais com autorização — ver 15-09 no plano da fase.
 */
export function Depoimentos() {
  return (
    <section className="pb-[120px]">
      <div className={WRAP}>
        <div className="flex flex-col gap-2 rounded-[20px] border border-dashed border-primary-300 p-10 text-center">
          <p className="m-0 font-display text-lg font-medium text-gb-ink">
            [Depoimentos reais das primeiras clientes]
          </p>
          <p className="m-0 text-sm text-gb-body">Fala, nome e salão, com autorização.</p>
        </div>
      </div>
    </section>
  );
}
