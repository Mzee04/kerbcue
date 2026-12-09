/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Release builds: the hosted backend origin, for example https://kerbcue.example.com. */
  readonly VITE_KERBCUE_BACKEND?: string
}
