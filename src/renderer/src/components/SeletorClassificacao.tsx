import type { Categoria, Classificacao, Transacao } from '../../../compartilhado/tipos'

interface Props {
  transacao: Transacao
  categorias: Categoria[]
  aoMudar: (classificacao: Classificacao) => void
}

const TRANSFERENCIA = 'transferencia'

/** Muda a categoria de um lançamento importado direto na lista. Salva ao escolher. */
function SeletorClassificacao({ transacao, categorias, aoMudar }: Props): React.JSX.Element {
  const entrada = transacao.valorCentavos > 0

  function mudar(valor: string): void {
    aoMudar({
      categoriaId: valor === '' || valor === TRANSFERENCIA ? null : Number(valor),
      transferencia: valor === TRANSFERENCIA
    })
  }

  return (
    <select
      className="compacto"
      aria-label={`Categoria: ${transacao.descricao}`}
      value={transacao.transferencia ? TRANSFERENCIA : (transacao.categoriaId ?? '')}
      onChange={(evento) => mudar(evento.target.value)}
    >
      <option value="">{entrada ? 'Entrada' : 'Sem categoria'}</option>
      <option value={TRANSFERENCIA}>Transferência</option>
      {!entrada &&
        categorias.map((categoria) => (
          <option key={categoria.id} value={categoria.id}>
            {categoria.nome}
          </option>
        ))}
    </select>
  )
}

export default SeletorClassificacao
