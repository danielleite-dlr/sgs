/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Onde o sistema responde; sem ela, o staging. */
  readonly VITE_URL_SISTEMA?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
