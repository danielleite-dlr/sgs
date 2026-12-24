import '@testing-library/jest-dom';

// Os testes de lógica pura rodam em `node`, onde não há DOM para preparar — e onde este
// arquivo inteiro quebraria em "window is not defined". O setup de jsdom fica atrás da
// checagem; o que é de runtime, e não de navegador, segue valendo para os dois.
if (typeof window === 'undefined') {
  // O Node 26 desta máquina expõe `sessionStorage` como global; o Node 22 do CI não.
  // Sem apagar, um teste que usa Web Storage passa aqui e quebra lá — foi assim que o
  // CI caiu no e0a4dcb. Apagando, a máquina local reprova o mesmo que o CI reprova.
  Reflect.deleteProperty(globalThis, 'sessionStorage');
  Reflect.deleteProperty(globalThis, 'localStorage');
} else {
  const localStorageMock = (() => {
    const storage = new Map<string, string>();
    return {
      clear: () => storage.clear(),
      getItem: (key: string) => storage.get(key) ?? null,
      key: (index: number) => [...storage.keys()][index] ?? null,
      get length() {
        return storage.size;
      },
      removeItem: (key: string) => storage.delete(key),
      setItem: (key: string, value: string) => storage.set(key, String(value)),
    };
  })();

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: localStorageMock,
  });
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: localStorageMock,
  });

  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: ResizeObserverMock,
  });

  // Radix Select/Popover use pointer capture + scrollIntoView, neither implemented in jsdom.
  if (!window.HTMLElement.prototype.hasPointerCapture) {
    window.HTMLElement.prototype.hasPointerCapture = () => false;
  }
  if (!window.HTMLElement.prototype.setPointerCapture) {
    window.HTMLElement.prototype.setPointerCapture = () => {};
  }
  if (!window.HTMLElement.prototype.releasePointerCapture) {
    window.HTMLElement.prototype.releasePointerCapture = () => {};
  }
  if (!window.HTMLElement.prototype.scrollIntoView) {
    window.HTMLElement.prototype.scrollIntoView = () => {};
  }
}

const NativeRequest = globalThis.Request;

class TestRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const requestInit = { ...init };
    delete requestInit.signal;
    super(input, requestInit);
  }
}

Object.defineProperty(globalThis, 'Request', {
  configurable: true,
  value: TestRequest,
});
