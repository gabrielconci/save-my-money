import { hoje } from '../../compartilhado/hoje'
import { dataExiste } from '../dataExiste'

// "save-my-money-2026-12-17-081203.db", com "-antes-da-atualizacao" quando for o caso.
const FORMATO =
  /^save-my-money-(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(\d{2})(-antes-da-atualizacao)?\.db$/

const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000

export interface NomeDeBackup {
  /** AAAA-MM-DD */
  data: string
  /** HH:MM */
  hora: string
  /** Cópia da versão antiga, feita antes de uma atualização do banco. */
  antesDaAtualizacao: boolean
}

const doisDigitos = (numero: number): string => String(numero).padStart(2, '0')

/** O nome leva a data e a hora do computador. Assim, a ordem alfabética é a ordem do tempo. */
export function nomeDoBackup(agora: Date, antesDaAtualizacao = false): string {
  const hora = [agora.getHours(), agora.getMinutes(), agora.getSeconds()].map(doisDigitos).join('')
  const sufixo = antesDaAtualizacao ? '-antes-da-atualizacao' : ''
  return `save-my-money-${hoje(agora)}-${hora}${sufixo}.db`
}

/** Lê a data e a hora do nome. Devolve null se o arquivo não for um backup do app. */
export function lerNomeDoBackup(nome: string): NomeDeBackup | null {
  const partes = FORMATO.exec(nome)
  if (!partes || !dataExiste(partes[1])) return null
  if (Number(partes[2]) > 23 || Number(partes[3]) > 59 || Number(partes[4]) > 59) return null
  return {
    data: partes[1],
    hora: `${partes[2]}:${partes[3]}`,
    antesDaAtualizacao: partes[5] !== undefined
  }
}

/** Só os backups do app, do mais antigo para o mais novo. Outros arquivos são ignorados. */
export function backupsDoApp(nomes: readonly string[]): string[] {
  return nomes.filter((nome) => lerNomeDoBackup(nome) !== null).sort()
}

/**
 * Diz se o backup do dia já foi feito. A cópia de antes de uma atualização não conta: ela guarda
 * a versão antiga do banco, e a nova também precisa da sua.
 */
export function temBackupDoDia(nomes: readonly string[], dia: string): boolean {
  return nomes.some((nome) => {
    const backup = lerNomeDoBackup(nome)
    return backup !== null && backup.data === dia && !backup.antesDaAtualizacao
  })
}

/** Os backups mais antigos, que passam dos `manter` mais recentes. Só backups do app. */
export function backupsParaApagar(nomes: readonly string[], manter: number): string[] {
  const backups = backupsDoApp(nomes)
  return backups.slice(0, Math.max(0, backups.length - manter))
}

/** Sem nenhum backup, ou o último tem mais de 2 dias. */
export function backupAtrasado(ultimaData: string | null, dia: string): boolean {
  if (ultimaData === null) return true
  return (Date.parse(dia) - Date.parse(ultimaData)) / MILISSEGUNDOS_POR_DIA > 2
}
