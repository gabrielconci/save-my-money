import type { DatabaseSync } from 'node:sqlite'

export interface NovaTransacao {
  contaId: number
  /** Formato AAAA-MM-DD. */
  data: string
  descricao: string
  /** Inteiro em centavos: saída é negativa e entrada é positiva. */
  valorCentavos: number
}

export interface Transacao extends NovaTransacao {
  id: number
}

export function criarTransacao(banco: DatabaseSync, transacao: NovaTransacao): number {
  // Os "?" enviam os valores separados do SQL, então um texto nunca vira comando.
  const resultado = banco
    .prepare(
      'INSERT INTO transacoes (conta_id, data, descricao, valor_centavos) VALUES (?, ?, ?, ?)'
    )
    .run(transacao.contaId, transacao.data, transacao.descricao, transacao.valorCentavos)
  return Number(resultado.lastInsertRowid)
}

/** Da mais recente para a mais antiga. */
export function listarTransacoes(banco: DatabaseSync): Transacao[] {
  return banco
    .prepare(
      `SELECT id, conta_id AS contaId, data, descricao, valor_centavos AS valorCentavos
       FROM transacoes
       ORDER BY data DESC, id DESC`
    )
    .all() as unknown as Transacao[]
}
