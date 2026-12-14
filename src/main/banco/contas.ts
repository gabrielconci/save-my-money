import type { DatabaseSync } from 'node:sqlite'

export interface Conta {
  id: number
  nome: string
  tipo: 'corrente' | 'cartao'
}

export function listarContas(banco: DatabaseSync): Conta[] {
  return banco.prepare('SELECT id, nome, tipo FROM contas ORDER BY id').all() as unknown as Conta[]
}
