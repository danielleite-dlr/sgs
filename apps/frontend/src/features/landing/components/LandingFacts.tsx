import { WRAP } from './ui';

const FACTS = [
  { n: '4', text: 'perfis de acesso: administradora, gerente, atendente e profissional' },
  { n: '15/20/30', text: 'minutos por horário, você escolhe o tamanho da grade' },
  { n: '6', text: 'formas de pagamento na mesma comanda, incluindo Pix e voucher' },
  { n: '1', text: 'só lugar para agenda, financeiro, clientes e contratos' },
];

export function LandingFacts() {
  return (
    <section aria-labelledby="facts-h" className="bg-primary-900 text-primary-100">
      <div className={`${WRAP} grid gap-9 py-[clamp(48px,7vw,80px)]`}>
        <h2
          id="facts-h"
          className="max-w-[760px] font-serif text-[clamp(1.65rem,3vw,2.3rem)] font-semibold leading-[1.18] tracking-[-0.015em] text-primary-100 [text-wrap:balance]"
        >
          Feito com quem vive a rotina de um studio de beleza
        </h2>
        <div className="grid grid-cols-2 border-t border-[#3B1A5E] min-[861px]:grid-cols-4">
          {FACTS.map((f) => (
            <div key={f.n} className="grid content-start gap-1.5 pr-5 pt-6">
              <span className="font-serif text-[clamp(2.2rem,4vw,3rem)] font-semibold leading-none tabular-nums text-white">
                {f.n}
              </span>
              <p className="max-w-[28ch] text-[0.93rem] text-primary-300">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
