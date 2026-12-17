import type { Banco, PainelBancos, Reserva, TipoReserva } from '../../compartilhado/tipos'

/** O banco como sai do banco de dados, ainda sem as somas. */
export type BancoSemSomas = Omit<Banco, 'reservasCentavos' | 'investidoCentavos' | 'totalCentavos'>

function somar(reservas: readonly Reserva[], tipo: TipoReserva): number {
  return reservas
    .filter((reserva) => reserva.tipo === tipo)
    .reduce((soma, reserva) => soma + reserva.valorCentavos, 0)
}

/** Soma cada banco e todos juntos. Tudo em centavos inteiros, sem número decimal. */
export function resumirBancos(bancos: readonly BancoSemSomas[]): PainelBancos {
  const comSomas = bancos.map((banco): Banco => {
    const reservasCentavos = somar(banco.reservas, 'reserva')
    const investidoCentavos = somar(banco.reservas, 'investimento')
    return {
      ...banco,
      reservasCentavos,
      investidoCentavos,
      totalCentavos: banco.saldoCentavos + reservasCentavos + investidoCentavos
    }
  })

  const total = (campo: 'saldoCentavos' | 'reservasCentavos' | 'investidoCentavos'): number =>
    comSomas.reduce((soma, banco) => soma + banco[campo], 0)

  const saldoCentavos = total('saldoCentavos')
  const reservasCentavos = total('reservasCentavos')
  const investidoCentavos = total('investidoCentavos')
  return {
    bancos: comSomas,
    saldoCentavos,
    reservasCentavos,
    investidoCentavos,
    patrimonioCentavos: saldoCentavos + reservasCentavos + investidoCentavos
  }
}
