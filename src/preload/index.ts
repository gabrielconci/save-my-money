import { contextBridge } from 'electron'

// Cada ação da tela terá sua própria função aqui. Nunca exponha o ipcRenderer.
const api = {}

contextBridge.exposeInMainWorld('api', api)
