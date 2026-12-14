import type { Api } from '../compartilhado/tipos'

declare global {
  interface Window {
    api: Api
  }
}
