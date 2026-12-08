/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  /** "false" hides the sample hosts on the start page map. */
  readonly VITE_DEMO_HOSTS?: string;
  /** A Photon geocoder; defaults to the public one at photon.komoot.io. */
  readonly VITE_GEOCODER_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
