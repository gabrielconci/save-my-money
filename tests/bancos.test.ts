import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { BancoDigitado } from '../src/compartilhado/tipos'
import { abrirBanco } from '../src/main/banco/abrirBanco'
import { excluirBanco, listarBancos, salvarBanco } from '../src/main/banco/bancos'
import { lerVersao, migracoes, migrar } from '../src/main/banco/migracoes'
import { listarTransacoes } from '../src/main/banco/transacoes'
import { resumirBancos } from '../src/main/bancos/resumirBancos'
import { validarBanco, type BancoValidado } from '../src/main/bancos/validarBanco'

const HOJE = '2026-12-17'

// Um banco fictício, como a tela envia.
const DIGITADO: BancoDigitado = {
  nome: '  Banco   Fictício ',
  nomeDasReservas: 'Cofres',
  saldo: '1.234,56',
  reservas: [
    { nome: 'Viagem', tipo: 'reserva', valor: '500,00' },
    { nome: 'CDB fictício', tipo: 'investimento', valor: 'R$ 2.000' }
  ]
}

function validado(mudancas: Partial<BancoDigitado> = {}): BancoValidado {
  const validacao = validarBanco({ ...DIGITADO, ...mudancas })
  if (!validacao.ok) throw new Error(validacao.erro)
  return validacao.banco
}

function erro(dados: unknown): string {
  const validacao = validarBanco(dados)
  return validacao.ok ? '' : validacao.erro
}

describe('validarBanco', () => {
  test('limpa os textos e converte os valores para centavos', () => {
    expect(validarBanco(DIGITADO)).toEqual({
      ok: true,
      banco: {
        nome: 'Banco Fictício',
        nomeDasReservas: 'Cofres',
        saldoCentavos: 123456,
        reservas: [
          { nome: 'Viagem', tipo: 'reserva', valorCentavos: 50000 },
          { nome: 'CDB fictício', tipo: 'investimento', valorCentavos: 200000 }
        ]
      }
    })
  })

  test('aceita saldo negativo e zero, e banco sem reservas', () => {
    expect(validado({ saldo: '-150,00' }).saldoCentavos).toBe(-15000)
    expect(validado({ saldo: '−150,00' }).saldoCentavos).toBe(-15000)
    expect(validado({ saldo: '0' }).saldoCentavos).toBe(0)
    expect(validado({ saldo: '-0,00' }).saldoCentavos).toBe(0)
    expect(validado({ reservas: [] }).reservas).toEqual([])
  })

  test('aceita reserva com valor zero, como uma caixinha recém-criada', () => {
    const reservas = [{ nome: 'Nova', tipo: 'reserva' as const, valor: '0,00' }]
    expect(validado({ reservas }).reservas[0].valorCentavos).toBe(0)
  })

  test.each([
    [null, 'Banco inválido.'],
    [{ ...DIGITADO, nome: '   ' }, 'Digite o nome do banco.'],
    [{ ...DIGITADO, nome: 'x'.repeat(41) }, 'até 40 caracteres'],
    [{ ...DIGITADO, nomeDasReservas: '' }, 'como o banco chama as reservas'],
    [{ ...DIGITADO, saldo: '12.5' }, 'saldo com vírgula'],
    [{ ...DIGITADO, saldo: 100 }, 'saldo com vírgula'],
    [{ ...DIGITADO, saldo: '' }, 'saldo com vírgula'],
    [{ ...DIGITADO, reservas: 'nada' }, 'lista de reservas é inválida'],
    [{ ...DIGITADO, reservas: [null] }, 'A reserva 1 é inválida.'],
    [{ ...DIGITADO, reservas: [{ nome: '', tipo: 'reserva', valor: '1' }] }, 'sem nome'],
    [
      { ...DIGITADO, reservas: [{ nome: 'A', tipo: 'outro', valor: '1' }] },
      'reserva ou investimento'
    ],
    [{ ...DIGITADO, reservas: [{ nome: 'A', tipo: 'reserva', valor: '-1' }] }, 'valor de "A"'],
    [
      {
        ...DIGITADO,
        reservas: [
          { nome: 'Viagem', tipo: 'reserva', valor: '1' },
          { nome: ' viagem ', tipo: 'investimento', valor: '2' }
        ]
      },
      'Há duas reservas chamadas "viagem".'
    ],
    [
      {
        ...DIGITADO,
        reservas: Array.from({ length: 51 }, (_, i) => ({
          nome: `R${i}`,
          tipo: 'reserva',
          valor: '1'
        }))
      },
      'até 50 reservas'
    ]
  ])('recusa %j', (dados, trecho) => {
    expect(erro(dados)).toContain(trecho)
  })
})

describe('resumirBancos', () => {
  test('soma cada banco e todos juntos', () => {
    const painel = resumirBancos([
      {
        id: 1,
        nome: 'A',
        nomeDasReservas: 'Caixinhas',
        saldoCentavos: 10000,
        atualizadoEm: HOJE,
        reservas: [
          { id: 1, nome: 'Viagem', tipo: 'reserva', valorCentavos: 5000 },
          { id: 2, nome: 'Casa', tipo: 'reserva', valorCentavos: 2550 },
          { id: 3, nome: 'CDB', tipo: 'investimento', valorCentavos: 100000 }
        ]
      },
      {
        id: 2,
        nome: 'B',
        nomeDasReservas: 'Porquinhos',
        saldoCentavos: -3000,
        atualizadoEm: null,
        reservas: []
      }
    ])
    expect(
      painel.bancos.map((b) => [b.reservasCentavos, b.investidoCentavos, b.totalCentavos])
    ).toEqual([
      [7550, 100000, 117550],
      [0, 0, -3000]
    ])
    expect(painel).toMatchObject({
      saldoCentavos: 7000,
      reservasCentavos: 7550,
      investidoCentavos: 100000,
      patrimonioCentavos: 114550
    })
  })

  test('sem bancos, tudo é zero', () => {
    expect(resumirBancos([])).toEqual({
      bancos: [],
      saldoCentavos: 0,
      reservasCentavos: 0,
      investidoCentavos: 0,
      patrimonioCentavos: 0
    })
  })
})

describe('bancos no banco de dados', () => {
  let banco: DatabaseSync

  beforeEach(() => {
    banco = abrirBanco(':memory:')
  })

  afterEach(() => {
    banco.close()
  })

  const nomes = (): string[] => listarBancos(banco).bancos.map(({ nome }) => nome)

  test('vêm com Nubank, Inter e Mercado Pago, zerados e sem atualização', () => {
    const painel = listarBancos(banco)
    expect(
      painel.bancos.map((b) => [b.nome, b.nomeDasReservas, b.saldoCentavos, b.atualizadoEm])
    ).toEqual([
      ['Nubank', 'Caixinhas', 0, null],
      ['Inter', 'Porquinhos', 0, null],
      ['Mercado Pago', 'Cofrinhos', 0, null]
    ])
    expect(painel.patrimonioCentavos).toBe(0)
  })

  test('cria um banco novo no fim da fila, atualizado hoje', () => {
    expect(salvarBanco(banco, null, validado(), HOJE)).toEqual({ ok: true })
    const criado = listarBancos(banco).bancos.at(-1)
    expect(criado).toMatchObject({
      nome: 'Banco Fictício',
      saldoCentavos: 123456,
      atualizadoEm: HOJE,
      reservasCentavos: 50000,
      investidoCentavos: 200000,
      totalCentavos: 373456
    })
    expect(criado?.reservas.map(({ nome }) => nome)).toEqual(['Viagem', 'CDB fictício'])
    expect(listarBancos(banco).patrimonioCentavos).toBe(373456)
  })

  test('editar troca o saldo e todas as reservas de uma vez', () => {
    const nubank = listarBancos(banco).bancos[0]
    salvarBanco(banco, nubank.id, validado({ nome: 'Nubank', nomeDasReservas: 'Caixinhas' }), HOJE)
    const outras = [{ nome: 'Emergência', tipo: 'reserva' as const, valor: '300,00' }]
    salvarBanco(
      banco,
      nubank.id,
      validado({ nome: 'Nubank', saldo: '-50,00', reservas: outras }),
      '2026-12-18'
    )

    const editado = listarBancos(banco).bancos[0]
    expect(editado).toMatchObject({
      saldoCentavos: -5000,
      atualizadoEm: '2026-12-18',
      totalCentavos: 25000
    })
    expect(editado.reservas.map(({ nome }) => nome)).toEqual(['Emergência'])
    expect(banco.prepare('SELECT count(*) AS n FROM reservas').get()).toEqual({ n: 1 })
  })

  test('não deixa repetir o nome de outro banco, nem com maiúsculas diferentes', () => {
    expect(salvarBanco(banco, null, validado({ nome: 'nubank' }), HOJE)).toEqual({
      ok: false,
      erro: 'Já existe um banco com esse nome.'
    })
    const inter = listarBancos(banco).bancos[1]
    expect(salvarBanco(banco, inter.id, validado({ nome: 'NUBANK' }), HOJE).ok).toBe(false)
    // O próprio nome, com outra escrita, pode.
    expect(salvarBanco(banco, inter.id, validado({ nome: 'INTER' }), HOJE)).toEqual({ ok: true })
    expect(nomes()).toEqual(['Nubank', 'INTER', 'Mercado Pago'])
  })

  test('editar um banco que não existe não cria nada', () => {
    expect(salvarBanco(banco, 999, validado(), HOJE)).toEqual({
      ok: false,
      erro: 'Este banco não existe mais.'
    })
    expect(nomes()).toHaveLength(3)
    expect(banco.prepare('SELECT count(*) AS n FROM reservas').get()).toEqual({ n: 0 })
  })

  test('apagar o banco apaga as reservas dele', () => {
    salvarBanco(banco, null, validado(), HOJE)
    const criado = listarBancos(banco).bancos.at(-1)
    expect(excluirBanco(banco, criado?.id ?? 0)).toBe(true)
    expect(excluirBanco(banco, criado?.id ?? 0)).toBe(false)
    expect(nomes()).toEqual(['Nubank', 'Inter', 'Mercado Pago'])
    expect(banco.prepare('SELECT count(*) AS n FROM reservas').get()).toEqual({ n: 0 })
  })

  test('o banco de dados recusa valores fora das regras', () => {
    const inserir = banco.prepare(
      'INSERT INTO reservas (banco_id, nome, tipo, valor_centavos) VALUES (1, ?, ?, ?)'
    )
    expect(() => inserir.run('Negativa', 'reserva', -1)).toThrow()
    expect(() => inserir.run('Tipo errado', 'poupanca', 1)).toThrow()
    expect(() => inserir.run('', 'reserva', 1)).toThrow()
    inserir.run('Viagem', 'reserva', 1)
    expect(() => inserir.run('VIAGEM', 'reserva', 1)).toThrow()
    expect(() =>
      banco.prepare("UPDATE bancos SET atualizado_em = '2026-02-30' WHERE id = 1").run()
    ).toThrow()
  })

  test('atualiza um banco da versão 4 sem perder os gastos', () => {
    const antigo = new DatabaseSync(':memory:')
    migrar(antigo, migracoes.slice(0, 4))
    antigo.exec(`INSERT INTO transacoes (conta_id, data, descricao, valor_centavos)
                 VALUES (1, '2026-12-10', 'Gasto fictício', -1050)`)
    migrar(antigo)
    expect(lerVersao(antigo)).toBe(migracoes.length)
    expect(listarTransacoes(antigo, '2026-12')).toHaveLength(1)
    expect(listarBancos(antigo).bancos).toHaveLength(3)
    antigo.close()
  })
})
