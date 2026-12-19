import { useId, useState } from 'react';
import { BTN_PRIMARY, DIAS_TESTE, FOCUS, SectionHead, WRAP } from '@/components/ui';

const SEGMENTOS = [
  { valor: 'salao', rotulo: 'Salão de beleza' },
  { valor: 'estetica', rotulo: 'Clínica de estética' },
  { valor: 'esmalteria', rotulo: 'Esmalteria' },
  { valor: 'noivas', rotulo: 'Studio de noivas' },
  { valor: 'outros', rotulo: 'Outros' },
] as const;

/**
 * O nginx do host do site proxya /public/ para o backend
 * (infra/nginx/gestorbeauty-site.conf), então a chamada é same-origin: sem CORS
 * e sem a URL da API dentro do build.
 */
const ENDPOINT = '/public/site-leads';

type Campo = 'fullName' | 'phone' | 'email' | 'segment';
type Erros = Partial<Record<Campo, string>>;

const VAZIO = { fullName: '', phone: '', email: '', segment: '' };

/** Mesma regra do backend: tira o 55, aceita 10 ou 11 dígitos. */
function telefoneValido(bruto: string): boolean {
  let d = bruto.replace(/\D/g, '');
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) d = d.slice(2);
  return d.length === 10 || d.length === 11;
}

function validar(v: typeof VAZIO): Erros {
  const e: Erros = {};
  const nome = v.fullName.trim();
  if (nome.length < 2 || nome.length > 120) e.fullName = 'Informe seu nome.';
  if (!telefoneValido(v.phone)) e.phone = 'Informe DDD e número, com 10 ou 11 dígitos.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Informe um e-mail válido.';
  if (!v.segment) e.segment = 'Escolha o segmento do seu negócio.';
  return e;
}

const CAMPO =
  `min-h-[52px] w-full rounded-xl border-2 border-gb-line bg-white px-4 text-base text-gb-ink ${FOCUS}`;
const ROTULO = 'text-[15px] font-semibold text-gb-ink';
const ERRO = 'text-[14px] font-medium text-error';

export function Contato() {
  const id = useId();
  const [valores, setValores] = useState(VAZIO);
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [falha, setFalha] = useState('');

  const mudar = (campo: Campo) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setValores((v) => ({ ...v, [campo]: e.target.value }));
    // O erro some assim que a pessoa mexe no campo: corrigir e continuar vendo
    // o aviso vermelho é o que faz desistir de formulário.
    setErros((x) => (x[campo] ? { ...x, [campo]: undefined } : x));
  };

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFalha('');
    const achados = validar(valores);
    setErros(achados);
    if (Object.keys(achados).length > 0) {
      document.getElementById(`${id}-${Object.keys(achados)[0]}`)?.focus();
      return;
    }
    setEnviando(true);
    try {
      const corpo = new FormData(e.currentTarget);
      const r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: valores.fullName.trim(),
          phone: valores.phone.trim(),
          email: valores.email.trim(),
          segment: valores.segment,
          website: corpo.get('website') ?? '',
        }),
      });
      if (!r.ok) {
        const dados = (await r.json().catch(() => null)) as { message?: string } | null;
        throw new Error(dados?.message || 'Não deu para enviar agora.');
      }
      setEnviado(true);
    } catch (err) {
      setFalha(err instanceof Error ? err.message : 'Não deu para enviar agora.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section id="comecar" className="bg-gb-wash py-[80px]">
      <div className={`${WRAP} flex flex-col gap-12`}>
        <SectionHead overline="Comece agora" title="Conte do seu negócio e a gente te chama.">
          <p className="m-0 text-lg leading-relaxed text-gb-body">
            Deixe seu contato e falamos com você para liberar seu teste grátis de {DIAS_TESTE} dias.
          </p>
        </SectionHead>

        {enviado ? (
          <p
            role="status"
            className="m-0 max-w-[560px] rounded-2xl border-2 border-primary bg-white px-6 py-8 text-lg text-gb-ink"
          >
            Recebemos seu contato. Em breve falamos com você.
          </p>
        ) : (
          <form noValidate onSubmit={enviar} className="flex max-w-[560px] flex-col gap-5">
            {/* Honeypot: fora da tela e fora da ordem de tabulação. Só robô preenche. */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute left-[-9999px] size-px"
            />

            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-fullName`} className={ROTULO}>
                Nome
              </label>
              <input
                id={`${id}-fullName`}
                name="fullName"
                type="text"
                autoComplete="name"
                value={valores.fullName}
                onChange={mudar('fullName')}
                aria-invalid={erros.fullName ? true : undefined}
                aria-describedby={erros.fullName ? `${id}-fullName-erro` : undefined}
                className={CAMPO}
              />
              {erros.fullName && (
                <p id={`${id}-fullName-erro`} className={ERRO}>
                  {erros.fullName}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-phone`} className={ROTULO}>
                Telefone (WhatsApp)
              </label>
              <input
                id={`${id}-phone`}
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(11) 98888-7777"
                value={valores.phone}
                onChange={mudar('phone')}
                aria-invalid={erros.phone ? true : undefined}
                aria-describedby={erros.phone ? `${id}-phone-erro` : undefined}
                className={CAMPO}
              />
              {erros.phone && (
                <p id={`${id}-phone-erro`} className={ERRO}>
                  {erros.phone}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-email`} className={ROTULO}>
                E-mail
              </label>
              <input
                id={`${id}-email`}
                name="email"
                type="email"
                autoComplete="email"
                value={valores.email}
                onChange={mudar('email')}
                aria-invalid={erros.email ? true : undefined}
                aria-describedby={erros.email ? `${id}-email-erro` : undefined}
                className={CAMPO}
              />
              {erros.email && (
                <p id={`${id}-email-erro`} className={ERRO}>
                  {erros.email}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-segment`} className={ROTULO}>
                Segmento
              </label>
              <select
                id={`${id}-segment`}
                name="segment"
                value={valores.segment}
                onChange={mudar('segment')}
                aria-invalid={erros.segment ? true : undefined}
                aria-describedby={erros.segment ? `${id}-segment-erro` : undefined}
                className={CAMPO}
              >
                <option value="">Escolha…</option>
                {SEGMENTOS.map((s) => (
                  <option key={s.valor} value={s.valor}>
                    {s.rotulo}
                  </option>
                ))}
              </select>
              {erros.segment && (
                <p id={`${id}-segment-erro`} className={ERRO}>
                  {erros.segment}
                </p>
              )}
            </div>

            {falha && (
              <p role="alert" className={ERRO}>
                {falha}
              </p>
            )}

            <div className="flex">
              <button type="submit" disabled={enviando} className={`${BTN_PRIMARY} disabled:opacity-60`}>
                {enviando ? 'Enviando…' : 'Quero testar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
