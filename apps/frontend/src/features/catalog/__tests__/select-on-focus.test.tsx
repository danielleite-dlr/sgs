import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { selectAllOnFocus } from '../utils/select-on-focus';

describe('selectAllOnFocus (duração do serviço)', () => {
  it('seleciona o valor ao focar e ignora só o primeiro mouseup', () => {
    const select = vi.spyOn(HTMLInputElement.prototype, 'select');
    render(<input type="number" aria-label="Duração" defaultValue={60} {...selectAllOnFocus()} />);
    const input = screen.getByLabelText('Duração');

    fireEvent.focus(input);
    expect(select).toHaveBeenCalledTimes(1);

    // O mouseup do clique que deu o foco não pode desfazer a seleção.
    expect(fireEvent.mouseUp(input)).toBe(false);
    // Os cliques seguintes posicionam o cursor normalmente.
    expect(fireEvent.mouseUp(input)).toBe(true);
    select.mockRestore();
  });
});
