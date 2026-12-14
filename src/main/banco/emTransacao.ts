import type { DatabaseSync } from 'node:sqlite'

/** Executa a ação por inteiro ou não executa nada: se algo falhar, o banco volta como estava. */
export function emTransacao<T>(banco: DatabaseSync, acao: () => T): T {
  banco.exec('BEGIN')
  try {
    const resultado = acao()
    banco.exec('COMMIT')
    return resultado
  } catch (erro) {
    if (banco.isTransaction) banco.exec('ROLLBACK')
    throw erro
  }
}
