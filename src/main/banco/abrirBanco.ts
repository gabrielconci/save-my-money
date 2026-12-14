import { DatabaseSync } from 'node:sqlite'
import { migrar } from './migracoes'

// Nos testes, o caminho ':memory:' cria um banco temporário, sem arquivo.
export function abrirBanco(caminho: string): DatabaseSync {
  const banco = new DatabaseSync(caminho)
  try {
    migrar(banco)
    return banco
  } catch (erro) {
    banco.close()
    throw erro
  }
}
