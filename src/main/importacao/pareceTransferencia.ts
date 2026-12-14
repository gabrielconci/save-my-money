const INVESTIMENTO = /\b(rdb|cdb|lci|lca|tesouro|fundos?|poupanca|porquinho)\b/

/**
 * Sugere se o lançamento só muda o dinheiro de lugar: pagar a fatura, guardar ou resgatar.
 * Na dúvida, diz que não, para um gasto nunca sumir do resumo sem você marcar.
 */
export function pareceTransferencia(descricao: string, valorCentavos: number): boolean {
  // Separa as letras dos acentos e apaga os acentos: "Aplicação" vira "aplicacao".
  const texto = descricao
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

  if (valorCentavos > 0) return /\bresgate\b/.test(texto) && INVESTIMENTO.test(texto)

  // Só "fatura" não basta: contas de luz e de internet também são faturas.
  const pagouCartao =
    /^pagamento (de |da )?fatura$/.test(texto) ||
    (/\bpagamento\b/.test(texto) && /\bfatura\b/.test(texto) && /\bcartao\b/.test(texto))
  return pagouCartao || (/\baplicacao\b/.test(texto) && INVESTIMENTO.test(texto))
}
