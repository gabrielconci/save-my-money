import { useCallback, useState } from 'react'
import type { Categoria, Classificacao, Conta, Transacao } from '../../../compartilhado/tipos'
import { filtrando, filtrarTransacoes, type Filtros, type Ordem } from '../filtros'
import { formatarData, formatarValor, nomeDaConta } from '../formatar'
import FiltroContas from './FiltroContas'
import Janelinha from './Janelinha'
import MiniCalendario from './MiniCalendario'
import SeletorClassificacao from './SeletorClassificacao'

interface Props {
  /** AAAA-MM */
  mes: string
  contas: Conta[]
  categorias: Categoria[]
  transacoes: Transacao[]
  filtros: Filtros
  aoMudarFiltros: (filtros: Filtros) => void
  idEmEdicao: number | null
  aoEditar: (transacao: Transacao) => void
  aoExcluir: (id: number) => void
  aoClassificar: (id: number, classificacao: Classificacao) => void
}

// Cada clique no cabeçalho Valor passa para a próxima ordem.
const PROXIMA_ORDEM: Record<Ordem, Ordem> = { data: 'maior', maior: 'menor', menor: 'data' }
const SETA: Record<Ordem, string> = { data: '', maior: ' ▼', menor: ' ▲' }

function ListaTransacoes({
  mes,
  contas,
  categorias,
  transacoes,
  filtros,
  aoMudarFiltros,
  idEmEdicao,
  aoEditar,
  aoExcluir,
  aoClassificar
}: Props): React.JSX.Element {
  const [idParaExcluir, setIdParaExcluir] = useState<number | null>(null)
  const [aberta, setAberta] = useState<'data' | 'conta' | null>(null)
  const fechar = useCallback(() => setAberta(null), [])

  if (transacoes.length === 0) return <p className="vazio">Nenhum lançamento neste mês.</p>

  const visiveis = filtrarTransacoes(transacoes, filtros)
  const diasComLancamento = new Set(transacoes.map(({ data }) => data))
  const mudar = (mudanca: Partial<Filtros>): void => aoMudarFiltros({ ...filtros, ...mudanca })

  return (
    <section className="lista" aria-label="Lançamentos do mês">
      {filtrando(filtros) && (
        <p className="filtrando">
          Mostrando {visiveis.length} de {transacoes.length} lançamentos.
          <button
            type="button"
            onClick={() =>
              aoMudarFiltros({ ...filtros, categoria: null, dia: null, contasOcultas: [] })
            }
          >
            Limpar filtros
          </button>
        </p>
      )}

      <table>
        <thead>
          <tr>
            <th className="com-filtro">
              <button
                type="button"
                className={filtros.dia ? 'cabecalho-filtro ativo' : 'cabecalho-filtro'}
                aria-expanded={aberta === 'data'}
                onClick={() => setAberta(aberta === 'data' ? null : 'data')}
              >
                {filtros.dia ? `Data: ${formatarData(filtros.dia).slice(0, 5)}` : 'Data'} ▾
              </button>
              {aberta === 'data' && (
                <Janelinha rotulo="Escolher o dia" aoFechar={fechar}>
                  <MiniCalendario
                    mes={mes}
                    diaEscolhido={filtros.dia}
                    diasComLancamento={diasComLancamento}
                    aoEscolher={(dia) => {
                      mudar({ dia })
                      fechar()
                    }}
                  />
                </Janelinha>
              )}
            </th>
            <th>Descrição</th>
            <th>Categoria</th>
            <th className="com-filtro">
              <button
                type="button"
                className={
                  filtros.contasOcultas.length > 0 ? 'cabecalho-filtro ativo' : 'cabecalho-filtro'
                }
                aria-expanded={aberta === 'conta'}
                onClick={() => setAberta(aberta === 'conta' ? null : 'conta')}
              >
                {filtros.contasOcultas.length > 0 ? 'Conta: algumas' : 'Conta'} ▾
              </button>
              {aberta === 'conta' && (
                <Janelinha rotulo="Escolher as contas" aoFechar={fechar}>
                  <FiltroContas
                    contas={contas}
                    contasOcultas={filtros.contasOcultas}
                    aoMudar={(contasOcultas) => mudar({ contasOcultas })}
                  />
                </Janelinha>
              )}
            </th>
            <th className="valor">
              <button
                type="button"
                className={filtros.ordem === 'data' ? 'cabecalho-filtro' : 'cabecalho-filtro ativo'}
                title="Ordenar pelo valor: maior primeiro, menor primeiro ou por data"
                onClick={() => mudar({ ordem: PROXIMA_ORDEM[filtros.ordem] })}
              >
                Valor{SETA[filtros.ordem]}
              </button>
            </th>
            <th className="botoes">Ações</th>
          </tr>
        </thead>
        <tbody>
          {visiveis.length === 0 && (
            <tr>
              <td colSpan={6} className="vazio">
                Nenhum lançamento com esses filtros.
              </td>
            </tr>
          )}
          {visiveis.map((transacao) => {
            const conta = contas.find(({ id }) => id === transacao.contaId)
            const categoria = categorias.find(({ id }) => id === transacao.categoriaId)
            return (
              <tr key={transacao.id} className={transacao.id === idEmEdicao ? 'em-edicao' : ''}>
                <td>{formatarData(transacao.data)}</td>
                <td className="descricao">{transacao.descricao}</td>
                <td className={categoria ? '' : 'vazio'}>
                  {transacao.importada ? (
                    <SeletorClassificacao
                      transacao={transacao}
                      categorias={categorias}
                      aoMudar={(classificacao) => aoClassificar(transacao.id, classificacao)}
                    />
                  ) : (
                    (categoria?.nome ?? 'Sem categoria')
                  )}
                </td>
                <td>{conta && nomeDaConta(conta)}</td>
                <td className={transacao.valorCentavos > 0 ? 'valor entrada' : 'valor'}>
                  {formatarValor(transacao.valorCentavos)}
                </td>
                <td className="botoes">
                  {transacao.importada ? (
                    <span className="suave">Do extrato</span>
                  ) : transacao.id === idParaExcluir ? (
                    <>
                      <button
                        type="button"
                        className="perigo"
                        onClick={() => {
                          setIdParaExcluir(null)
                          aoExcluir(transacao.id)
                        }}
                      >
                        Confirmar exclusão
                      </button>
                      <button type="button" onClick={() => setIdParaExcluir(null)}>
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => aoEditar(transacao)}>
                        Editar
                      </button>
                      <button type="button" onClick={() => setIdParaExcluir(transacao.id)}>
                        Excluir
                      </button>
                    </>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

export default ListaTransacoes
