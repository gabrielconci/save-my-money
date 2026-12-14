/** Soma ou subtrai meses: mudarMes('2026-01', -1) é '2025-12'. */
export function mudarMes(mes: string, quantidade: number): string {
  const [ano, numero] = mes.split('-').map(Number)
  const total = ano * 12 + (numero - 1) + quantidade
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/** '2026-02' vira "fevereiro de 2026". */
export function nomeDoMes(mes: string): string {
  const [ano, numero] = mes.split('-').map(Number)
  return new Date(ano, numero - 1, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric'
  })
}
