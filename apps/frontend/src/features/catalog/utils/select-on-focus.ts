import type { FocusEvent, MouseEvent } from 'react';

/**
 * Props para campos curtos (duração, quantidade): ao entrar no campo, o valor
 * fica todo selecionado e o que for digitado substitui o número anterior
 * (ex.: 60 vira 30, e não 030). O primeiro mouseup depois do foco é ignorado
 * porque o navegador desfaria a seleção ao soltar o clique; os cliques
 * seguintes posicionam o cursor normalmente.
 */
export function selectAllOnFocus() {
  let justFocused = false;
  return {
    onFocus: (e: FocusEvent<HTMLInputElement>) => {
      justFocused = true;
      e.currentTarget.select();
    },
    onMouseUp: (e: MouseEvent<HTMLInputElement>) => {
      if (justFocused) e.preventDefault();
      justFocused = false;
    },
  };
}
