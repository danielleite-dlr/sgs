import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportClientError } from '@/lib/error-reporter';

interface Props {
  children: ReactNode;
}

interface State {
  quebrou: boolean;
}

/**
 * Quick 261209-log: tela branca passa a virar aviso para a pessoa e linha no log.
 *
 * Sem isso, um erro de render deixava a página vazia e sem rastro nenhum: a
 * cliente ligava contando o que viu e não havia o que olhar.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { quebrou: false };

  static getDerivedStateFromError(): State {
    return { quebrou: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportClientError({
      message: error.message,
      stack: `${error.stack ?? ''}\n--- componentes ---${info.componentStack ?? ''}`,
      component: 'react-render',
    });
  }

  render(): ReactNode {
    if (!this.state.quebrou) return this.props.children;
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center gap-sm p-6 text-center"
        data-testid="app-error-boundary"
      >
        <h1 className="text-lg font-semibold text-neutral-900">
          Algo quebrou nesta tela
        </h1>
        <p className="max-w-md text-sm text-neutral-600">
          O erro já foi registrado. Recarregue a página para continuar; se
          acontecer de novo no mesmo lugar, avise o suporte.
        </p>
        <button
          type="button"
          className="rounded-md bg-primary-700 px-4 py-2 text-sm font-medium text-white"
          onClick={() => window.location.reload()}
          data-testid="app-error-reload"
        >
          Recarregar
        </button>
      </div>
    );
  }
}
