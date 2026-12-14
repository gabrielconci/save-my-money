import { ipcMain } from 'electron'
import type { DatabaseSync } from 'node:sqlite'
import { hoje } from '../compartilhado/hoje'
import type { Categoria, Conta, DadosDoMes, Resultado } from '../compartilhado/tipos'
import { listarCategorias } from './banco/categorias'
import { listarContas } from './banco/contas'
import {
  atualizarGasto,
  classificarImportada,
  criarTransacao,
  excluirGasto,
  listarTransacoes,
  type NovaTransacao
} from './banco/transacoes'
import { validarClassificacao } from './gastos/validarClassificacao'
import { validarGasto } from './gastos/validarGasto'
import { registrarIpcImportacao } from './ipcImportacao'
import { resumirGastos } from './resumo/resumirGastos'

const NAO_ENCONTRADO: Resultado = { ok: false, erro: 'Este gasto não existe mais.' }

/** Liga cada função de window.api ao banco. */
export function registrarIpc(banco: DatabaseSync): void {
  registrarIpcImportacao(banco)

  const idsDasCategorias = (): number[] => listarCategorias(banco).map(({ id }) => id)

  function validarEGravar(dados: unknown, gravar: (gasto: NovaTransacao) => Resultado): Resultado {
    const validacao = validarGasto(dados, {
      contas: listarContas(banco).map((conta) => conta.id),
      categorias: idsDasCategorias(),
      hoje: hoje()
    })
    return validacao.ok ? gravar(validacao.gasto) : validacao
  }

  ipcMain.handle('contas:listar', (): Conta[] => listarContas(banco))

  ipcMain.handle('categorias:listar', (): Categoria[] => listarCategorias(banco))

  // A lista e o resumo saem da mesma leitura, então nunca discordam.
  ipcMain.handle('mes:carregar', (_, mes: unknown): DadosDoMes => {
    if (typeof mes !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
      throw new Error('Mês inválido.')
    }
    const transacoes = listarTransacoes(banco, mes)
    return { mes, transacoes, resumo: resumirGastos(transacoes, listarCategorias(banco)) }
  })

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

  ipcMain.handle('transacoes:classificar', (_, id: unknown, dados: unknown): Resultado => {
    const classificacao = validarClassificacao(dados, idsDasCategorias())
    if (
      !Number.isSafeInteger(id) ||
      !classificacao ||
      !classificarImportada(banco, id as number, classificacao)
    ) {
      return { ok: false, erro: 'Não foi possível mudar a categoria.' }
    }
    return { ok: true }
  })
}
