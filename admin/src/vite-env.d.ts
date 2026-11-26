/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `mock` (default) or `http` (the REST API in backend/). */
  readonly VITE_DATA_SOURCE?: string;
  /** Base URL of the API when `VITE_DATA_SOURCE=http`. Default: http://localhost:4000 */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
