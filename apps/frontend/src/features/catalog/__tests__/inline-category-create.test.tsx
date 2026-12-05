import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing';
import { InlineCategoryCreate } from '../components/InlineCategoryCreate';
import { CategoriesQuery, CreateCategoryMutation } from '../api/categorias.api';

const created = { id: 'cat-new', name: 'Estética facial', parentId: null, displayOrder: 0 };

function mocks(errors: { code: string; message: string; field: string | null }[] = []) {
  return [
    {
      request: { query: CreateCategoryMutation, variables: { input: { name: 'Estética facial' } } },
      result: {
        data: { createCategory: { category: errors.length ? null : created, errors } },
      },
    },
    {
      request: { query: CategoriesQuery },
      result: { data: { categories: [{ ...created, coverImageUrl: null, children: [] }] } },
    },
  ];
}

describe('InlineCategoryCreate (Novo serviço)', () => {
  it('cria a categoria e devolve o id para o formulário selecionar', async () => {
    const onCreated = vi.fn();
    render(
      <MockedProvider mocks={mocks()} addTypename={false}>
        <InlineCategoryCreate onCreated={onCreated} />
      </MockedProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Nova categoria/ }));
    fireEvent.change(screen.getByLabelText('Nome da nova categoria'), {
      target: { value: 'Estética facial' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar' }));
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('cat-new'));
    expect(screen.getByRole('button', { name: /Nova categoria/ })).toBeInTheDocument();
  });

  it('Enter cria sem enviar o formulário em volta', async () => {
    const onCreated = vi.fn();
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <MockedProvider mocks={mocks()} addTypename={false}>
        <form onSubmit={onSubmit}>
          <InlineCategoryCreate onCreated={onCreated} />
        </form>
      </MockedProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Nova categoria/ }));
    const input = screen.getByLabelText('Nome da nova categoria');
    fireEvent.change(input, { target: { value: 'Estética facial' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('cat-new'));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('nome curto não chama a API e mostra o erro', () => {
    const onCreated = vi.fn();
    render(
      <MockedProvider mocks={[]} addTypename={false}>
        <InlineCategoryCreate onCreated={onCreated} />
      </MockedProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Nova categoria/ }));
    fireEvent.change(screen.getByLabelText('Nome da nova categoria'), { target: { value: 'a' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('pelo menos 2 caracteres');
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('erro do servidor aparece e o campo continua aberto', async () => {
    const onCreated = vi.fn();
    render(
      <MockedProvider
        mocks={mocks([
          {
            code: 'CATEGORY_NAME_TAKEN',
            message: 'Já existe uma categoria com esse nome.',
            field: 'name',
          },
        ])}
        addTypename={false}
      >
        <InlineCategoryCreate onCreated={onCreated} />
      </MockedProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Nova categoria/ }));
    fireEvent.change(screen.getByLabelText('Nome da nova categoria'), {
      target: { value: 'Estética facial' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe uma categoria');
    expect(onCreated).not.toHaveBeenCalled();
  });
});
