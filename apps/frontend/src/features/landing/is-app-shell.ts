/**
 * Detecta se a página roda como app instalado (e não como site no navegador).
 * O app Android anexa 'GestorBeautyApp/1' ao User-Agent (apps/mobile/capacitor.config.ts)
 * e o PWA instalado abre em start_url '/' em modo standalone.
 */
export function isInstalledApp(): boolean {
  try {
    if (typeof navigator !== 'undefined' && /GestorBeautyApp/i.test(navigator.userAgent)) {
      return true;
    }
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches
    ) {
      return true;
    }
    // iOS (Safari) expõe navigator.standalone no PWA adicionado à tela inicial.
    return (
      typeof navigator !== 'undefined' &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}
