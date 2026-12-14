import type { DatabaseSync } from 'node:sqlite'
import type { Conta } from '../../compartilhado/tipos'

export function listarContas(banco: DatabaseSync): Conta[] {
  return banco.prepare('SELECT id, nome, tipo FROM contas ORDER BY id').all() as unknown as Conta[]
}
