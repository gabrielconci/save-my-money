import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  backupAntesDeAtualizar,
  BACKUPS_GUARDADOS,
  copiarBanco,
  criarBackups
} from '../src/main/backup/backup'
import {
  backupAtrasado,
  backupsDoApp,
  backupsParaApagar,
  lerNomeDoBackup,
  nomeDoBackup,
  temBackupDoDia
} from '../src/main/backup/nomesDosBackups'
import { abrirBanco } from '../src/main/banco/abrirBanco'
import { lerVersao, migracoes, migrar } from '../src/main/banco/migracoes'

// 17/12/2026 às 08:12:03, no fuso do computador.
const AGORA = new Date(2026, 11, 17, 8, 12, 3)

/** Um nome de backup do dia 1 ao 31 de dezembro de 2026, às 10h. */
const doDia = (dia: number): string =>
  `save-my-money-2026-12-${String(dia).padStart(2, '0')}-100000.db`

describe('nomes dos backups', () => {
  test('levam a data e a hora do computador', () => {
    expect(nomeDoBackup(AGORA)).toBe('save-my-money-2026-12-17-081203.db')
    expect(nomeDoBackup(AGORA, true)).toBe(
      'save-my-money-2026-12-17-081203-antes-da-atualizacao.db'
    )
  })

  test('são lidos de volta; outros arquivos não são backups', () => {
    expect(lerNomeDoBackup('save-my-money-2026-12-17-081203.db')).toEqual({
      data: '2026-12-17',
      hora: '08:12',
      antesDaAtualizacao: false
    })
    expect(lerNomeDoBackup(nomeDoBackup(AGORA, true))?.antesDaAtualizacao).toBe(true)
    for (const outro of [
      'save-my-money.db',
      'save-my-money-2026-12-17-081203.db.parcial',
      'save-my-money-2026-02-30-081203.db',
      'save-my-money-2026-12-17-251203.db',
      'notas.txt'
    ]) {
      expect(lerNomeDoBackup(outro), outro).toBeNull()
    }
  })

  test('ficam em ordem do mais antigo para o mais novo', () => {
    expect(backupsDoApp(['notas.txt', doDia(3), doDia(1), doDia(2)])).toEqual([
      doDia(1),
      doDia(2),
      doDia(3)
    ])
  })

  test('o backup de antes de uma atualização não conta como o do dia', () => {
    expect(temBackupDoDia([doDia(17)], '2026-12-17')).toBe(true)
    expect(temBackupDoDia([doDia(16)], '2026-12-17')).toBe(false)
    expect(temBackupDoDia([nomeDoBackup(AGORA, true)], '2026-12-17')).toBe(false)
  })

  test('apaga só os mais antigos que passam do limite, e só backups do app', () => {
    const nomes = ['notas.txt', ...Array.from({ length: 31 }, (_, i) => doDia(i + 1))]
    expect(backupsParaApagar(nomes, 30)).toEqual([doDia(1)])
    expect(backupsParaApagar(nomes, 40)).toEqual([])
  })

  test('está atrasado sem backup ou com o último de mais de 2 dias', () => {
    expect(backupAtrasado(null, '2026-12-17')).toBe(true)
    expect(backupAtrasado('2026-12-15', '2026-12-17')).toBe(false)
    expect(backupAtrasado('2026-12-14', '2026-12-17')).toBe(true)
  })
})

describe('cópias de verdade', () => {
  let pasta: string
  let banco: DatabaseSync

  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), 'save-my-money-teste-'))
    banco = abrirBanco(join(pasta, 'save-my-money.db'))
    banco.exec(`INSERT INTO transacoes (conta_id, data, descricao, valor_centavos)
                VALUES (1, '2026-12-17', 'Gasto fictício', -1050)`)
  })

  afterEach(() => {
    banco.close()
    rmSync(pasta, { recursive: true, force: true })
  })

  const backups = (): string => join(pasta, 'backups')

  test('a cópia abre e tem os mesmos dados', () => {
    const nome = copiarBanco(banco, backups(), AGORA)
    const copia = new DatabaseSync(join(backups(), nome), { readOnly: true })
    expect(copia.prepare('SELECT descricao, valor_centavos AS v FROM transacoes').all()).toEqual([
      { descricao: 'Gasto fictício', v: -1050 }
    ])
    expect(lerVersao(copia)).toBe(migracoes.length)
    copia.close()
    // Não sobra a cópia temporária.
    expect(readdirSync(backups())).toEqual([nome])
  })

  test('dois pedidos no mesmo segundo não dão erro', () => {
    copiarBanco(banco, backups(), AGORA)
    expect(() => copiarBanco(banco, backups(), AGORA)).not.toThrow()
  })

  test('guarda só os 30 mais recentes e não toca em outros arquivos', () => {
    copiarBanco(banco, backups(), AGORA)
    for (let dia = 1; dia <= BACKUPS_GUARDADOS; dia++)
      writeFileSync(join(backups(), doDia(dia)), '')
    writeFileSync(join(backups(), 'notas.txt'), 'minhas anotações')

    copiarBanco(banco, backups(), new Date(2026, 11, 31, 23, 0, 0))
    const ficaram = readdirSync(backups())
    expect(backupsDoApp(ficaram)).toHaveLength(BACKUPS_GUARDADOS)
    expect(ficaram).not.toContain(doDia(1))
    expect(ficaram).not.toContain(doDia(2))
    expect(ficaram).toContain('notas.txt')
  })

  test('faz o backup do dia só uma vez e informa o estado', () => {
    let agora = AGORA
    const servico = criarBackups(banco, backups(), 'banco.db', () => agora)
    expect(servico.estado()).toMatchObject({ ultimo: null, quantidade: 0, atrasado: true })

    servico.fazerDoDiaSeFaltar()
    agora = new Date(2026, 11, 17, 9, 0, 0)
    servico.fazerDoDiaSeFaltar()
    expect(servico.estado()).toEqual({
      ultimo: { data: '2026-12-17', hora: '08:12' },
      quantidade: 1,
      atrasado: false,
      falhou: false,
      pasta: backups(),
      arquivoDoBanco: 'banco.db'
    })

    agora = new Date(2026, 11, 18, 7, 30, 0)
    servico.fazerDoDiaSeFaltar()
    expect(servico.estado()).toMatchObject({ ultimo: { data: '2026-12-18' }, quantidade: 2 })
  })

  test('uma falha aparece no estado e não derruba o app', () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    // Um arquivo no lugar da pasta impede a cópia.
    const ocupado = join(pasta, 'ocupado')
    writeFileSync(ocupado, '')
    const servico = criarBackups(banco, ocupado, 'banco.db', () => AGORA)

    expect(() => servico.fazerDoDiaSeFaltar()).not.toThrow()
    expect(servico.estado()).toMatchObject({ falhou: true, atrasado: true })
    expect(() => servico.fazerAgora()).toThrow()
    expect(erro).toHaveBeenCalledWith('O backup do dia falhou.')
    erro.mockRestore()
  })
})

describe('backup antes de atualizar o banco', () => {
  let pasta: string

  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), 'save-my-money-teste-'))
  })

  afterEach(() => {
    rmSync(pasta, { recursive: true, force: true })
  })

  test('guarda a versão antiga antes de atualizar', () => {
    const arquivo = join(pasta, 'save-my-money.db')
    const antigo = new DatabaseSync(arquivo)
    migrar(antigo, migracoes.slice(0, 3))
    antigo.close()

    const banco = abrirBanco(arquivo, backupAntesDeAtualizar(join(pasta, 'backups')))
    expect(lerVersao(banco)).toBe(migracoes.length)
    banco.close()

    const [copia] = readdirSync(join(pasta, 'backups'))
    expect(lerNomeDoBackup(copia)?.antesDaAtualizacao).toBe(true)
    const guardado = new DatabaseSync(join(pasta, 'backups', copia), { readOnly: true })
    expect(lerVersao(guardado)).toBe(3)
    guardado.close()
  })

  test('não copia um banco novo nem um que já está atualizado', () => {
    const antes = vi.fn()
    const arquivo = join(pasta, 'save-my-money.db')
    abrirBanco(arquivo, antes).close()
    abrirBanco(arquivo, antes).close()
    expect(antes).not.toHaveBeenCalled()
  })

  test('se o backup falhar, o banco não é atualizado', () => {
    const arquivo = join(pasta, 'save-my-money.db')
    const antigo = new DatabaseSync(arquivo)
    migrar(antigo, migracoes.slice(0, 3))
    antigo.close()
    const ocupado = join(pasta, 'ocupado')
    writeFileSync(ocupado, '')

    expect(() => abrirBanco(arquivo, backupAntesDeAtualizar(ocupado))).toThrow(
      'Não foi possível fazer o backup antes de atualizar o banco. Nada foi mudado.'
    )
    const intacto = new DatabaseSync(arquivo, { readOnly: true })
    expect(lerVersao(intacto)).toBe(3)
    intacto.close()
    expect(existsSync(join(pasta, 'backups'))).toBe(false)
  })
})
