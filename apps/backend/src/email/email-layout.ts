/**
 * Layout dos e-mails transacionais do Gestor Beauty (quick 261218-mrc).
 *
 * Tabela em vez de flex/grid e estilo inline porque cliente de e-mail (Outlook, Gmail
 * no Android) ignora `<style>` e layout moderno. Cores da marca: papel #F7F6F3, cartão
 * branco com borda neutral-200, ação em roxo #7E22CE, rodapé em neutral-500.
 *
 * O logo é servido pelo próprio frontend (`FRONTEND_URL`); cliente que bloqueia imagem
 * remota mostra o `alt`, por isso ele é o nome da marca por extenso.
 */

const PAPEL = '#F7F6F3';
const CARTAO = '#FFFFFF';
const BORDA = '#E5E7EB';
const TEXTO = '#1F2937';
const APAGADO = '#6B7280';
const ROXO = '#7E22CE';

export interface EmailButton {
  label: string;
  href: string;
}

export interface EmailLayoutParams {
  /** Base pública do frontend, de onde sai o logo. Sem barra no fim. */
  appUrl: string;
  /** Primeira linha em destaque, acima do corpo. */
  heading: string;
  /** Blocos de HTML já escapados. */
  body: string;
  button?: EmailButton;
  /** Linha fina abaixo do botão (ex.: validade do link). */
  note?: string;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Monta o e-mail inteiro: papel, cartão com logo, corpo, botão e rodapé. */
export function renderEmail({
  appUrl,
  heading,
  body,
  button,
  note,
}: EmailLayoutParams): string {
  const base = appUrl.replace(/\/+$/, '');
  const logo = escapeHtml(`${base}/email/logo-gestor-beauty.png`);
  const fonte = "font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;";

  const botao = button
    ? `<tr><td style="padding: 8px 32px 4px;">
         <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
           <td bgcolor="${ROXO}" style="border-radius: 6px;">
             <a href="${escapeHtml(button.href)}"
                style="display: inline-block; padding: 12px 22px; ${fonte} font-size: 15px; font-weight: 600; color: #FFFFFF; text-decoration: none; border-radius: 6px;">${escapeHtml(button.label)}</a>
           </td>
         </tr></table>
       </td></tr>`
    : '';

  const rodape = note
    ? `<tr><td style="padding: 8px 32px 0; ${fonte} font-size: 13px; line-height: 20px; color: ${APAGADO};">${escapeHtml(note)}</td></tr>`
    : '';

  return `<!doctype html>
<html lang="pt-BR"><body style="margin: 0; padding: 0; background-color: ${PAPEL};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: ${PAPEL};">
  <tr><td align="center" style="padding: 28px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; background-color: ${CARTAO}; border: 1px solid ${BORDA}; border-radius: 8px;">
      <tr><td style="padding: 28px 32px 4px;">
        <img src="${logo}" alt="Gestor Beauty" width="180" height="32" style="display: block; width: 180px; height: auto; border: 0;">
      </td></tr>
      <tr><td style="padding: 20px 32px 0; ${fonte} font-size: 18px; line-height: 26px; font-weight: 600; color: ${TEXTO};">${escapeHtml(heading)}</td></tr>
      <tr><td style="padding: 10px 32px 0; ${fonte} font-size: 15px; line-height: 23px; color: ${TEXTO};">${body}</td></tr>
      ${botao}
      ${rodape}
      <tr><td style="padding: 28px 32px 24px;">
        <div style="border-top: 1px solid ${BORDA}; padding-top: 14px; ${fonte} font-size: 12px; line-height: 18px; color: ${APAGADO};">
          Gestor Beauty — gestão para salões, clínicas de estética e studios de noivas.
        </div>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}
