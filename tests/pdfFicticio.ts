/** Um texto numa posição da página: x da esquerda para a direita, y de baixo para cima. */
export type TextoNaPagina = [x: number, y: number, texto: string]

/**
 * Monta um PDF mínimo, com uma página para cada lista de textos. Usa a fonte Helvetica com a
 * codificação do Windows, que tem acentos e o "•". Não tem o "−" tipográfico: use o hífen.
 */
export function montarPdfComPosicoes(paginas: TextoNaPagina[][]): Uint8Array {
  const primeiraPagina = 4
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${paginas.map((_, i) => `${primeiraPagina + i * 2} 0 R`).join(' ')}] ` +
      `/Count ${paginas.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  ]
  for (const [indice, textos] of paginas.entries()) {
    const conteudo = `BT /F1 10 Tf ${textos
      .map(([x, y, texto]) => `1 0 0 1 ${x} ${y} Tm (${escapar(texto)}) Tj`)
      .join(' ')} ET`
    objetos.push(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ' +
        `/Contents ${primeiraPagina + indice * 2 + 1} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
      `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`
    )
  }

  // Cada caractere vira um byte (latin1), então o tamanho do texto é a posição no arquivo.
  let pdf = '%PDF-1.4\n'
  const posicoes: number[] = []
  objetos.forEach((objeto, indice) => {
    posicoes.push(pdf.length)
    pdf += `${indice + 1} 0 obj\n${objeto}\nendobj\n`
  })
  const tabela = pdf.length
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`
  pdf += posicoes.map((posicao) => `${String(posicao).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${tabela}\n%%EOF\n`
  return new Uint8Array(Buffer.from(pdf, 'latin1'))
}

/** Monta o PDF a partir das linhas: cada pedaço da linha fica numa coluna. */
export function montarPdf(paginas: string[][][]): Uint8Array {
  return montarPdfComPosicoes(
    paginas.map((linhas) =>
      linhas.flatMap((pedacos, linha) =>
        pedacos.map((texto, coluna): TextoNaPagina => [40 + coluna * 180, 800 - linha * 14, texto])
      )
    )
  )
}

function escapar(texto: string): string {
  return texto.replace(/[\\()]/g, (caractere) => `\\${caractere}`).replaceAll('•', '\x95')
}

/** Fatura fictícia no formato do Nubank, com vencimento em 12/02/2026. Nenhum dado é real. */
export const FATURA_NUBANK: string[][][] = [
  [
    ['Data de vencimento: 12 FEV 2026'],
    ['FATURA 12 FEV 2026', 'EMISSÃO E ENVIO 05 FEV 2026'],
    ['RESUMO DA FATURA ATUAL'],
    ['Fatura anterior', 'R$ 200,00'],
    ['Pagamento recebido', '-R$ 200,00'],
    ['Total de compras de todos os cartões, 05 JAN a 05 FEV', 'R$ 1.130,00'],
    ['Total a pagar', 'R$ 1.130,00'],
    ['PRÓXIMAS FATURAS']
  ],
  [
    ['FATURA 12 FEV 2026', 'EMISSÃO E ENVIO 05 FEV 2026'],
    ['TRANSAÇÕES'],
    ['PESSOA FICTICIA', 'R$ 1.130,00'],
    ['10 JAN'],
    ['•••• 0000', 'Padaria Imaginária', 'R$ 30,00'],
    ['20 JAN'],
    ['•••• 0000', 'Loja Exemplo - Parcela 1/3', 'R$ 1.100,00'],
    ['Pagamentos e Financiamentos', '-R$ 200,00'],
    ['15 JAN'],
    ['Pagamento em 15 JAN', '-R$ 200,00']
  ]
]
