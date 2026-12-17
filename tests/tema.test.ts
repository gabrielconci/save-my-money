import { expect, test } from 'vitest'
import { lerPreferencia, PROXIMA_PREFERENCIA, resolverTema } from '../src/renderer/src/tema'

test('sem escolha guardada, ou com uma desconhecida, segue o sistema', () => {
  expect(lerPreferencia(null)).toBe('sistema')
  expect(lerPreferencia('roxo')).toBe('sistema')
  expect(lerPreferencia('claro')).toBe('claro')
  expect(lerPreferencia('escuro')).toBe('escuro')
})

test('"sistema" vira o tema do sistema; as outras escolhas valem sempre', () => {
  expect(resolverTema('sistema', true)).toBe('claro')
  expect(resolverTema('sistema', false)).toBe('escuro')
  expect(resolverTema('claro', false)).toBe('claro')
  expect(resolverTema('escuro', true)).toBe('escuro')
})

test('o botão passa por Sistema, Claro e Escuro e volta ao começo', () => {
  expect(PROXIMA_PREFERENCIA.sistema).toBe('claro')
  expect(PROXIMA_PREFERENCIA.claro).toBe('escuro')
  expect(PROXIMA_PREFERENCIA.escuro).toBe('sistema')
})
