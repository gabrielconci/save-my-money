/** Uma linha da página: os pedaços de texto que estão na mesma altura, da esquerda para a direita. */
export type LinhaPdf = string[]

export type ExtracaoPdf = { ok: true; linhas: LinhaPdf[] } | { ok: false; erro: string }

/**
 * Tira o texto de um PDF, página por página. O PDF não guarda linhas, só pedaços de texto e a
 * posição de cada um. Por isso os pedaços com a mesma altura viram uma linha.
 */
export async function extrairLinhasPdf(arquivo: Uint8Array): Promise<ExtracaoPdf> {
  // O pdfjs é grande. Só carrega quando alguém abre um PDF.
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')

  // O pdfjs não aceita o Buffer do Node e pode tomar posse dos bytes. Por isso recebe uma cópia
  // como Uint8Array puro.
  const tarefa = getDocument({ data: new Uint8Array(arquivo), verbosity: 0 })
  try {
    const pdf = await tarefa.promise
    const linhas: LinhaPdf[] = []
    for (let numero = 1; numero <= pdf.numPages; numero++) {
      const pagina = await pdf.getPage(numero)
      const conteudo = await pagina.getTextContent()
      const porAltura = new Map<number, { x: number; texto: string }[]>()
      for (const item of conteudo.items) {
        if (!('str' in item)) continue
        const texto = item.str.replace(/\s+/g, ' ').trim()
        if (texto === '') continue
        const altura = Math.round(item.transform[5])
        const pedacos = porAltura.get(altura) ?? []
        pedacos.push({ x: item.transform[4], texto })
        porAltura.set(altura, pedacos)
      }
      // No PDF, a altura cresce de baixo para cima. A primeira linha é a mais alta.
      const alturas = [...porAltura.keys()].sort((a, b) => b - a)
      for (const altura of alturas) {
        const pedacos = porAltura.get(altura) ?? []
        linhas.push(pedacos.sort((a, b) => a.x - b.x).map((pedaco) => pedaco.texto))
      }
    }
    return { ok: true, linhas }
  } catch (erro) {
    if (erro instanceof Error && erro.name === 'PasswordException') {
      return { ok: false, erro: 'O PDF está protegido por senha.' }
    }
    return { ok: false, erro: 'Não foi possível ler este PDF.' }
  } finally {
    await tarefa.destroy()
  }
}
