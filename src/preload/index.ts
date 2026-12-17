import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../compartilhado/tipos'

// Cada ação da tela tem sua própria função aqui. Nunca exponha o ipcRenderer.
const api: Api = {
  listarContas: () => ipcRenderer.invoke('contas:listar'),
  listarCategorias: () => ipcRenderer.invoke('categorias:listar'),
  carregarMes: (mes) => ipcRenderer.invoke('mes:carregar', mes),
  criarGasto: (gasto) => ipcRenderer.invoke('gastos:criar', gasto),
  editarGasto: (id, gasto) => ipcRenderer.invoke('gastos:editar', id, gasto),
  excluirGasto: (id) => ipcRenderer.invoke('gastos:excluir', id),
  classificarImportada: (id, classificacao) =>
    ipcRenderer.invoke('transacoes:classificar', id, classificacao),
  escolherExtrato: () => ipcRenderer.invoke('importacao:escolherArquivo'),
  escolherContaDoExtrato: (contaId) => ipcRenderer.invoke('importacao:escolherConta', contaId),
  salvarExtrato: (transferencias) => ipcRenderer.invoke('importacao:salvar', transferencias),
  cancelarExtrato: () => ipcRenderer.invoke('importacao:cancelar'),
  listarRegras: () => ipcRenderer.invoke('regras:listar'),
  criarRegra: (regra) => ipcRenderer.invoke('regras:criar', regra),
  excluirRegra: (id) => ipcRenderer.invoke('regras:excluir', id),
  estadoDoBackup: () => ipcRenderer.invoke('backup:estado'),
  fazerBackupAgora: () => ipcRenderer.invoke('backup:fazerAgora'),
  abrirPastaDeBackups: () => ipcRenderer.invoke('backup:abrirPasta'),
  listarBancos: () => ipcRenderer.invoke('bancos:listar'),
  salvarBanco: (id, banco) => ipcRenderer.invoke('bancos:salvar', id, banco),
  excluirBanco: (id) => ipcRenderer.invoke('bancos:excluir', id)
}

contextBridge.exposeInMainWorld('api', api)
