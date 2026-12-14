import { expect, test } from 'vitest'
import { lerValor } from '../src/main/gastos/lerValor'
import { formatarCentavos, formatarData, formatarValor } from '../src/renderer/src/formatar'

test('mostra a data no formato brasileiro', () => {
  expect(formatarData('2026-02-05')).toBe('05/02/2026')
})

test.each([
  [-5, '-R$ 0,05'],
  [-1050, '-R$ 10,50'],
  [500000, 'R$ 5.000,00'],
  [-123456789, '-R$ 1.234.567,89']
])('mostra %i centavos como %s', (centavos, texto) => {
  expect(formatarValor(centavos)).toBe(texto)
})

test('o valor preenchido ao editar é lido de volta sem mudar', () => {
  for (const centavos of [1, 10, 115, 3590, 123456, 100000000]) {
    expect(lerValor(formatarCentavos(centavos))).toBe(centavos)
  }
})
