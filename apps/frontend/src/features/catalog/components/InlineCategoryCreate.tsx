import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CategoriesQuery, CreateCategoryMutation } from '../api/categorias.api';
import type { CreateCategoryResult } from '../api/categorias.api';

interface Props {
  /** Chamado com o id da categoria criada, para o formulário já selecioná-la. */
  onCreated: (categoryId: string) => void;
}

/**
 * Cadastro rápido de categoria dentro do "Novo serviço": quem cadastra o
 * primeiro serviço de uma empresa nova não precisa sair do modal.
 * Fica dentro do <form> do serviço, por isso nada aqui é submit.
 */
export function InlineCategoryCreate({ onCreated }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [createCat, { loading }] = useMutation<CreateCategoryResult>(CreateCategoryMutation, {
    refetchQueries: [{ query: CategoriesQuery }],
    awaitRefetchQueries: true,
  });

  const close = () => {
    setOpen(false);
    setName('');
    setError(null);
  };

  const create = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('O nome da categoria deve ter pelo menos 2 caracteres.');
      return;
    }
    try {
      const res = await createCat({ variables: { input: { name: trimmed } } });
      const payload = res.data?.createCategory;
      const first = payload?.errors?.[0];
      if (first || !payload?.category) {
        setError(first?.message ?? 'Não foi possível criar a categoria.');
        return;
      }
      onCreated(payload.category.id);
      toast.success(`Categoria ${payload.category.name} criada.`);
      close();
    } catch {
      setError('Não foi possível criar a categoria. Tente de novo.');
    }
  };

  if (!open) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-1 px-0 text-primary-700 hover:bg-transparent"
        onClick={() => setOpen(true)}
      >
        <Plus size={14} className="mr-1" aria-hidden="true" />
        Nova categoria
      </Button>
    );
  }

  return (
    <div className="mt-2 space-y-1 rounded-md border border-neutral-200 p-2">
      <label htmlFor="inline-category-name" className="text-xs font-medium text-neutral-600">
        Nome da nova categoria
      </label>
      <div className="flex items-center gap-2">
        <Input
          id="inline-category-name"
          autoFocus
          value={name}
          maxLength={80}
          placeholder="Ex.: Estética facial"
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            // Enter cria a categoria em vez de enviar o formulário do serviço.
            if (e.key === 'Enter') {
              e.preventDefault();
              void create();
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'inline-category-error' : undefined}
        />
        <Button type="button" size="sm" onClick={() => void create()} disabled={loading}>
          {loading ? 'Criando…' : 'Criar'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={close} disabled={loading}>
          Cancelar
        </Button>
      </div>
      {error && (
        <p id="inline-category-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
