import { normalizarTexto } from '../../compartilhado/normalizarTexto'
import type { NovaRegra } from '../../compartilhado/tipos'

const TAMANHO_MAXIMO = 60

export type ValidacaoRegra = { ok: true; regra: NovaRegra } | { ok: false; erro: string }

/** Confere a regra que veio da tela e devolve o termo já normalizado. */
export function validarRegra(dados: unknown, categorias: readonly number[]): ValidacaoRegra {
  if (typeof dados !== 'object' || dados === null) {
    return { ok: false, erro: 'Preencha o termo e a categoria.' }
  }
  const { termo, categoriaId } = dados as Record<string, unknown>

  const normalizado = typeof termo === 'string' ? normalizarTexto(termo) : ''
  if (normalizado === '') return { ok: false, erro: 'Digite um termo com letras ou números.' }
  if (normalizado.length > TAMANHO_MAXIMO) {
    return { ok: false, erro: `O termo pode ter no máximo ${TAMANHO_MAXIMO} caracteres.` }
  }
  if (typeof categoriaId !== 'number' || !categorias.includes(categoriaId)) {
    return { ok: false, erro: 'Escolha uma categoria da lista.' }
  }
  return { ok: true, regra: { termo: normalizado, categoriaId } }
}
