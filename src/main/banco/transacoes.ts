import type { DatabaseSync } from 'node:sqlite'
import type { Classificacao, Transacao } from '../../compartilhado/tipos'

/** Uma transação anotada à mão. As do extrato entram por importacao.ts. */
export type NovaTransacao = Omit<Transacao, 'id' | 'importada' | 'transferencia'>

export function criarTransacao(banco: DatabaseSync, transacao: NovaTransacao): number {
  // Os "?" enviam os valores separados do SQL, então um texto nunca vira comando.
  const resultado = banco
    .prepare(
      `INSERT INTO transacoes (conta_id, categoria_id, data, descricao, valor_centavos)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      transacao.contaId,
      transacao.categoriaId,
      transacao.data,
      transacao.descricao,
      transacao.valorCentavos
    )
  return Number(resultado.lastInsertRowid)
}

/** Só altera gastos anotados à mão. Devolve false se não encontrar o gasto. */
export function atualizarGasto(banco: DatabaseSync, id: number, gasto: NovaTransacao): boolean {
  const resultado = banco
    .prepare(
      `UPDATE transacoes
       SET conta_id = ?, categoria_id = ?, data = ?, descricao = ?, valor_centavos = ?
       WHERE id = ? AND valor_centavos < 0 AND identificador IS NULL`
    )
    .run(gasto.contaId, gasto.categoriaId, gasto.data, gasto.descricao, gasto.valorCentavos, id)
  return Number(resultado.changes) === 1
}

/** Só apaga gastos anotados à mão: um importado voltaria na próxima importação. */
export function excluirGasto(banco: DatabaseSync, id: number): boolean {
  const resultado = banco
    .prepare('DELETE FROM transacoes WHERE id = ? AND valor_centavos < 0 AND identificador IS NULL')
    .run(id)
  return Number(resultado.changes) === 1
}

/**
 * A única mudança permitida em um lançamento importado. Transferência não tem categoria, e
 * entrada também não: as categorias são de gastos.
 */
export function classificarImportada(
  banco: DatabaseSync,
  id: number,
  { categoriaId, transferencia }: Classificacao
): boolean {
  const categoria = transferencia ? null : categoriaId
  const resultado = banco
    .prepare(
      `UPDATE transacoes SET categoria_id = ?, transferencia = ?
       WHERE id = ? AND identificador IS NOT NULL AND (valor_centavos < 0 OR ? IS NULL)`
    )
    .run(categoria, Number(transferencia), id, categoria)
  return Number(resultado.changes) === 1
}

/** As transações de um mês (AAAA-MM), da mais recente para a mais antiga. */
export function listarTransacoes(banco: DatabaseSync, mes: string): Transacao[] {
  const linhas = banco
    .prepare(
      `SELECT id, conta_id AS contaId, categoria_id AS categoriaId, data, descricao,
              valor_centavos AS valorCentavos, transferencia,
              identificador IS NOT NULL AS importada
       FROM transacoes
       WHERE data BETWEEN ? AND ?
       ORDER BY data DESC, id DESC`
    )
    .all(`${mes}-01`, `${mes}-31`) as unknown as (Omit<Transacao, 'importada' | 'transferencia'> & {
    importada: number
    transferencia: number
  })[]

  // O SQLite não tem verdadeiro e falso: guarda 1 e 0.
  return linhas.map((linha) => ({
    ...linha,
    importada: linha.importada === 1,
    transferencia: linha.transferencia === 1
  }))
}
