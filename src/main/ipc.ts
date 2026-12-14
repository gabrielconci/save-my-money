import { ipcMain } from 'electron'
import type { DatabaseSync } from 'node:sqlite'
import { hoje } from '../compartilhado/hoje'
import type { Conta, Resultado, Transacao } from '../compartilhado/tipos'
import { listarContas } from './banco/contas'
import {
  atualizarGasto,
  criarTransacao,
  excluirGasto,
  listarTransacoes,
  type NovaTransacao
} from './banco/transacoes'
import { validarGasto } from './gastos/validarGasto'

const NAO_ENCONTRADO: Resultado = { ok: false, erro: 'Este gasto não existe mais.' }

/** Liga cada função de window.api ao banco. */
export function registrarIpc(banco: DatabaseSync): void {
  function validarEGravar(dados: unknown, gravar: (gasto: NovaTransacao) => Resultado): Resultado {
    const contas = listarContas(banco).map((conta) => conta.id)
    const validacao = validarGasto(dados, contas, hoje())
    return validacao.ok ? gravar(validacao.gasto) : validacao
  }

  ipcMain.handle('contas:listar', (): Conta[] => listarContas(banco))

  ipcMain.handle('transacoes:listar', (): Transacao[] => listarTransacoes(banco))

  ipcMain.handle('gastos:criar', (_, dados: unknown): Resultado =>
    validarEGravar(dados, (gasto) => {
      criarTransacao(banco, gasto)
      return { ok: true }
    })
  )

  ipcMain.handle('gastos:editar', (_, id: unknown, dados: unknown): Resultado => {
    if (!Number.isSafeInteger(id)) return NAO_ENCONTRADO
    return validarEGravar(dados, (gasto) =>
      atualizarGasto(banco, id as number, gasto) ? { ok: true } : NAO_ENCONTRADO
    )
  })

  ipcMain.handle('gastos:excluir', (_, id: unknown): Resultado => {
    if (!Number.isSafeInteger(id)) return NAO_ENCONTRADO
    return excluirGasto(banco, id as number) ? { ok: true } : NAO_ENCONTRADO
  })
}
