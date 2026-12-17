import type { Conta } from '../../compartilhado/tipos'

/** 2026-02-05 vira 05/02/2026. */
export function formatarData(data: string): string {
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

/** 123456 vira "1.234,56". Ignora o sinal. */
export function formatarCentavos(centavos: number): string {
  const digitos = String(Math.abs(centavos)).padStart(3, '0')
  const reais = digitos.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, '.')
  return `${reais},${digitos.slice(-2)}`
}

/** -1050 vira "-R$ 10,50". */
export function formatarValor(centavos: number): string {
  return `${centavos < 0 ? '-' : ''}R$ ${formatarCentavos(centavos)}`
}

/** -2000 vira "-20,00": o valor como aparece no campo, ao editar. O main lê de volta o mesmo. */
export function formatarParaEditar(centavos: number): string {
  return `${centavos < 0 ? '-' : ''}${formatarCentavos(centavos)}`
}

/** Diferencia a conta do cartão do mesmo banco. */
export function nomeDaConta(conta: Conta): string {
  return conta.tipo === 'cartao' ? `${conta.nome} (cartão)` : `${conta.nome} (conta)`
}
