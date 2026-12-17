/** O que você escolheu no botão. "sistema" segue o tema do Pop!_OS. */
export type PreferenciaTema = 'sistema' | 'claro' | 'escuro'

/** O tema que de fato aparece na tela. */
export type Tema = 'claro' | 'escuro'

// Cada clique no botão passa para a próxima escolha.
export const PROXIMA_PREFERENCIA: Record<PreferenciaTema, PreferenciaTema> = {
  sistema: 'claro',
  claro: 'escuro',
  escuro: 'sistema'
}

export const NOME_DA_PREFERENCIA: Record<PreferenciaTema, string> = {
  sistema: 'Sistema',
  claro: 'Claro',
  escuro: 'Escuro'
}

const CHAVE = 'tema'
const SISTEMA_CLARO = '(prefers-color-scheme: light)'

/** Um valor guardado desconhecido, ou nenhum, vale como "sistema". */
export function lerPreferencia(guardado: string | null): PreferenciaTema {
  return guardado === 'claro' || guardado === 'escuro' ? guardado : 'sistema'
}

export function resolverTema(preferencia: PreferenciaTema, sistemaClaro: boolean): Tema {
  if (preferencia !== 'sistema') return preferencia
  return sistemaClaro ? 'claro' : 'escuro'
}

let preferenciaAtual: PreferenciaTema = 'sistema'

function aplicar(): void {
  const tema = resolverTema(preferenciaAtual, window.matchMedia(SISTEMA_CLARO).matches)
  // O CSS troca a lista de cores pelo atributo data-tema do <html>.
  document.documentElement.dataset.tema = tema
}

/** Aplica o tema guardado antes de a tela aparecer e acompanha as mudanças do sistema. */
export function iniciarTema(): PreferenciaTema {
  preferenciaAtual = lerPreferencia(localStorage.getItem(CHAVE))
  aplicar()
  window.matchMedia(SISTEMA_CLARO).addEventListener('change', aplicar)
  return preferenciaAtual
}

export function escolherTema(preferencia: PreferenciaTema): void {
  preferenciaAtual = preferencia
  localStorage.setItem(CHAVE, preferencia)
  aplicar()
}
