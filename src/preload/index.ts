import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../compartilhado/tipos'

// Cada ação da tela tem sua própria função aqui. Nunca exponha o ipcRenderer.
const api: Api = {
  listarContas: () => ipcRenderer.invoke('contas:listar'),
  listarCategorias: () => ipcRenderer.invoke('categorias:listar'),
  carregarMes: (mes) => ipcRenderer.invoke('mes:carregar', mes),
  criarGasto: (gasto) => ipcRenderer.invoke('gastos:criar', gasto),
  editarGasto: (id, gasto) => ipcRenderer.invoke('gastos:editar', id, gasto),
  excluirGasto: (id) => ipcRenderer.invoke('gastos:excluir', id)
}

contextBridge.exposeInMainWorld('api', api)
