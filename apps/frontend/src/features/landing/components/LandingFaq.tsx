import { Plus } from 'lucide-react';
import { FOCUS, SectionHead, WRAP } from './ui';

const FAQ = [
  {
    q: 'Preciso instalar alguma coisa?',
    a: 'Não. O Gestor Beauty funciona no navegador do computador, do tablet e do celular. No celular, você pode adicionar o ícone à tela inicial e usar como um aplicativo.',
  },
  {
    q: 'Consigo usar com uma equipe grande?',
    a: 'Sim. A agenda mostra uma coluna por profissional, e cada pessoa entra com o próprio acesso e as permissões que você definir.',
  },
  {
    q: 'Como funciona a comissão das profissionais?',
    a: 'Você define o percentual por profissional e por serviço. Ao fechar a comanda, a comissão de cada item é calculada sozinha e aparece no relatório de comissões.',
  },
  {
    q: 'Posso cobrar sinal no agendamento?',
    a: 'Pode. O sinal fica registrado no agendamento e é abatido automaticamente na comanda no dia do atendimento.',
  },
  {
    q: 'Meus dados ficam seguros?',
    a: 'Os dados de cada studio ficam isolados dos demais, com backup e acesso controlado por usuário. Você pode ativar a verificação em duas etapas no login.',
  },
];

export function LandingFaq() {
  return (
    <section id="perguntas" className="pb-[clamp(56px,8vw,96px)]">
      <div className={WRAP}>
        <SectionHead overline="Perguntas frequentes" title="Dúvidas antes de começar" />
        <div className="grid max-w-[860px]">
          {FAQ.map((item) => (
            <details key={item.q} className="group border-t border-neutral-200 last:border-b">
              <summary
                className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-[18px] font-serif text-[1.12rem] font-semibold text-neutral-800 [&::-webkit-details-marker]:hidden ${FOCUS}`}
              >
                {item.q}
                <Plus
                  size={20}
                  aria-hidden="true"
                  className="shrink-0 text-primary transition-transform group-open:rotate-45 motion-reduce:transition-none"
                />
              </summary>
              <p className="max-w-[68ch] pb-5 text-neutral-600">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
