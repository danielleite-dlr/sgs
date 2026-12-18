import { FOCUS, SectionHead, WRAP } from '@/components/ui';

const PERGUNTAS = [
  {
    pergunta: 'Preciso instalar alguma coisa?',
    resposta: 'Não. O Gestor Beauty funciona no navegador do computador e do celular.',
  },
  {
    pergunta: 'Consigo trazer minhas clientes de outro sistema?',
    resposta: '[Descreva aqui como funciona a importação: planilha, suporte, prazo.]',
  },
  {
    pergunta: 'Os dados da anamnese ficam seguros?',
    resposta:
      'A ficha de anamnese tem acesso restrito por perfil, separada do restante do cadastro, seguindo a LGPD para dados de saúde.',
  },
  {
    pergunta: 'Posso cancelar quando quiser?',
    resposta: '[Confirme a regra de cancelamento e fidelidade.]',
  },
  {
    pergunta: 'Serve para quem trabalha sozinha?',
    resposta: 'Serve. O plano Solo foi pensado para quem atende e administra ao mesmo tempo.',
  },
];

export function Duvidas() {
  return (
    <section id="duvidas" className="pb-[120px]">
      <div className={`${WRAP} flex flex-col gap-12`}>
        <SectionHead overline="Dúvidas" title="Perguntas frequentes." />
        <div>
          {PERGUNTAS.map((p) => (
            <details key={p.pergunta} className="border-b border-gb-line py-[18px]">
              <summary
                className={`flex min-h-11 cursor-pointer items-center font-display text-[17px] font-medium text-gb-ink ${FOCUS} rounded-sm`}
              >
                {p.pergunta}
              </summary>
              <p className="mb-0 mt-2 text-base leading-relaxed text-gb-body">{p.resposta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
