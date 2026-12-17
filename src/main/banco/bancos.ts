import type { DatabaseSync } from 'node:sqlite'
import type { PainelBancos, Reserva, Resultado } from '../../compartilhado/tipos'
import { resumirBancos, type BancoSemSomas } from '../bancos/resumirBancos'
import type { BancoValidado } from '../bancos/validarBanco'
import { emTransacao } from './emTransacao'

// Neste arquivo, "banco" é o banco de dados, como no resto do app. Os bancos do painel (Nubank,
// Inter) aparecem como "dados", "linha" ou "id".

const NAO_ENCONTRADO: Resultado = { ok: false, erro: 'Este banco não existe mais.' }

/** Os bancos na ordem em que foram criados, com as reservas e as somas. */
export function listarBancos(banco: DatabaseSync): PainelBancos {
  const linhas = banco
    .prepare(
      `SELECT id, nome, nome_das_reservas AS nomeDasReservas, saldo_centavos AS saldoCentavos,
              atualizado_em AS atualizadoEm
       FROM bancos
       ORDER BY id`
    )
    .all() as unknown as Omit<BancoSemSomas, 'reservas'>[]

  const reservas = banco
    .prepare(
      `SELECT id, banco_id AS bancoId, nome, tipo, valor_centavos AS valorCentavos
       FROM reservas
       ORDER BY id`
    )
    .all() as unknown as (Reserva & { bancoId: number })[]

  return resumirBancos(
    linhas.map((linha) => ({
      ...linha,
      reservas: reservas
        .filter(({ bancoId }) => bancoId === linha.id)
        .map(({ id, nome, tipo, valorCentavos }) => ({ id, nome, tipo, valorCentavos }))
    }))
  )
}

/**
 * Cria (id null) ou atualiza um banco, com todas as reservas de uma vez: as antigas saem e as da
 * tela entram. Ou muda tudo, ou nada muda. Marca o banco como atualizado no dia.
 */
export function salvarBanco(
  banco: DatabaseSync,
  id: number | null,
  dados: BancoValidado,
  hoje: string
): Resultado {
  return emTransacao(banco, () => {
    const repetido = banco
      .prepare('SELECT 1 FROM bancos WHERE nome = ? COLLATE NOCASE AND id IS NOT ?')
      .get(dados.nome, id)
    if (repetido) return { ok: false, erro: 'Já existe um banco com esse nome.' }

    let bancoId: number
    if (id === null) {
      const criado = banco
        .prepare(
          `INSERT INTO bancos (nome, nome_das_reservas, saldo_centavos, atualizado_em)
           VALUES (?, ?, ?, ?)`
        )
        .run(dados.nome, dados.nomeDasReservas, dados.saldoCentavos, hoje)
      bancoId = Number(criado.lastInsertRowid)
    } else {
      const atualizado = banco
        .prepare(
          `UPDATE bancos SET nome = ?, nome_das_reservas = ?, saldo_centavos = ?, atualizado_em = ?
           WHERE id = ?`
        )
        .run(dados.nome, dados.nomeDasReservas, dados.saldoCentavos, hoje, id)
      if (Number(atualizado.changes) !== 1) return NAO_ENCONTRADO
      bancoId = id
      banco.prepare('DELETE FROM reservas WHERE banco_id = ?').run(bancoId)
    }

    const inserir = banco.prepare(
      'INSERT INTO reservas (banco_id, nome, tipo, valor_centavos) VALUES (?, ?, ?, ?)'
    )
    for (const reserva of dados.reservas) {
      inserir.run(bancoId, reserva.nome, reserva.tipo, reserva.valorCentavos)
    }
    return { ok: true }
  })
}

/** Apaga o banco e, junto, as reservas dele. */
export function excluirBanco(banco: DatabaseSync, id: number): boolean {
  const resultado = banco.prepare('DELETE FROM bancos WHERE id = ?').run(id)
  return Number(resultado.changes) === 1
}
