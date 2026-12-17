import { DatabaseSync } from 'node:sqlite'
import { lerVersao, migracoes, migrar } from './migracoes'

/**
 * Abre o banco e aplica as migrações que faltam. antesDeAtualizar roda só quando um banco que já
 * existe vai ser atualizado: é a hora de guardar uma cópia. Um banco novo não tem o que perder.
 * Nos testes, o caminho ':memory:' cria um banco temporário, sem arquivo.
 */
export function abrirBanco(
  caminho: string,
  antesDeAtualizar?: (banco: DatabaseSync) => void
): DatabaseSync {
  const banco = new DatabaseSync(caminho)
  try {
    const versao = lerVersao(banco)
    if (antesDeAtualizar && versao > 0 && versao < migracoes.length) antesDeAtualizar(banco)
    migrar(banco)
    return banco
  } catch (erro) {
    banco.close()
    throw erro
  }
}
