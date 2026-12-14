import { describe, expect, test } from 'vitest'
import { hoje } from '../src/compartilhado/hoje'
import { lerValor } from '../src/main/gastos/lerValor'
import { validarGasto } from '../src/main/gastos/validarGasto'

describe('lerValor', () => {
  test.each([
    ['35', 3500],
    ['35,9', 3590],
    ['35,90', 3590],
    ['0,05', 5],
    ['1,15', 115],
    ['1234,56', 123456],
    ['1.234,56', 123456],
    ['1.234', 123400],
    ['R$ 10,50', 1050],
    [' 10,50 ', 1050],
    ['0', 0]
  ])('lê "%s" como %i centavos', (texto, centavos) => {
    expect(lerValor(texto)).toBe(centavos)
  })

  test.each(['', 'abc', '10,999', '35.90', '1.23,45', '-10', '10,', ',50', '1e3', '9999999999'])(
    'recusa "%s"',
    (texto) => {
      expect(lerValor(texto)).toBeNull()
    }
  )
})

describe('validarGasto', () => {
  const digitado = {
    valor: '35,90',
    descricao: '  Lanche fictício ',
    contaId: 4,
    categoriaId: 2,
    data: '2026-01-15'
  }
  const validar = (dados: unknown): ReturnType<typeof validarGasto> =>
    validarGasto(dados, { contas: [1, 4], categorias: [2], hoje: '2026-01-15' })

  test('converte em saída negativa e tira os espaços da descrição', () => {
    expect(validar(digitado)).toEqual({
      ok: true,
      gasto: {
        contaId: 4,
        categoriaId: 2,
        data: '2026-01-15',
        descricao: 'Lanche fictício',
        valorCentavos: -3590
      }
    })
  })

  test('aceita gasto sem categoria', () => {
    expect(validar({ ...digitado, categoriaId: null }).ok).toBe(true)
  })

  test.each([
    ['valor que não é número', { valor: 'abc' }, 'vírgula'],
    ['valor que não é texto', { valor: 35.9 }, 'vírgula'],
    ['valor zero', { valor: '0,00' }, 'maior que zero'],
    ['descrição vazia', { descricao: '  ' }, 'descrição'],
    ['descrição longa demais', { descricao: 'a'.repeat(201) }, '200'],
    ['conta inexistente', { contaId: 2 }, 'conta'],
    ['categoria inexistente', { categoriaId: 3 }, 'categoria'],
    ['categoria que não veio', { categoriaId: undefined }, 'categoria'],
    ['data vazia', { data: '' }, 'data válida'],
    ['data inexistente', { data: '2025-02-30' }, 'data válida'],
    ['ano incompleto', { data: '0026-01-15' }, 'data válida'],
    ['data futura', { data: '2026-01-16' }, 'futuro']
  ])('recusa %s', (_, mudanca, erro) => {
    expect(validar({ ...digitado, ...mudanca })).toEqual({
      ok: false,
      erro: expect.stringContaining(erro)
    })
  })

  test.each([null, undefined, 'texto'])('recusa %s no lugar do gasto', (dados) => {
    expect(validar(dados).ok).toBe(false)
  })
})

test('hoje usa o dia do computador, mesmo perto da meia-noite', () => {
  expect(hoje(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  expect(hoje(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05')
})
