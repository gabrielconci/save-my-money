import { useCallback, useEffect, useState } from 'react'
import { hoje } from '../../compartilhado/hoje'
import type {
  Categoria,
  Classificacao,
  Conta,
  DadosDoMes,
  EscolhaDeArquivo,
  PreviaImportacao,
  Transacao
} from '../../compartilhado/tipos'
import { SEM_FILTROS, type Filtros } from './filtros'
import {
  escolherTema,
  NOME_DA_PREFERENCIA,
  PROXIMA_PREFERENCIA,
  type PreferenciaTema
} from './tema'
import Camaleao from './components/Camaleao'
import FormularioGasto from './components/FormularioGasto'
import JanelaBackup from './components/JanelaBackup'
import Janelinha from './components/Janelinha'
import ListaTransacoes from './components/ListaTransacoes'
import PainelBancos from './components/PainelBancos'
import ResumoMes from './components/ResumoMes'
import SeletorMes from './components/SeletorMes'
import TelaImportacao from './components/TelaImportacao'
import TelaRegras from './components/TelaRegras'

function App({ preferenciaInicial }: { preferenciaInicial: PreferenciaTema }): React.JSX.Element {
  const [tema, setTema] = useState(preferenciaInicial)
  const [contas, setContas] = useState<Conta[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [mes, setMesSemFiltro] = useState(() => hoje().slice(0, 7))
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS)
  const [dados, setDados] = useState<DadosDoMes | null>(null)
  // Aumentar este número faz o efeito abaixo buscar o mês de novo.
  const [atualizacao, setAtualizacao] = useState(0)
  const [emEdicao, setEmEdicao] = useState<Transacao | null>(null)
  const [previa, setPrevia] = useState<PreviaImportacao | null>(null)
  const [verRegras, setVerRegras] = useState(false)
  const [verBackup, setVerBackup] = useState(false)
  const fecharBackup = useCallback(() => setVerBackup(false), [])
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    Promise.all([window.api.listarContas(), window.api.listarCategorias()])
      .then(([contas, categorias]) => {
        setContas(contas)
        setCategorias(categorias)
      })
      .catch(() => setErro('Não foi possível carregar as contas e categorias.'))
  }, [])

  useEffect(() => {
    // Se o mês mudar antes de a resposta chegar, a resposta antiga é ignorada.
    let ignorar = false
    window.api
      .carregarMes(mes)
      .then((novos) => {
        if (!ignorar) setDados(novos)
      })
      .catch(() => {
        if (!ignorar) setErro('Não foi possível carregar os gastos.')
      })
    return () => {
      ignorar = true
    }
  }, [mes, atualizacao])

  /** Troca o mês. O filtro de dia sai, porque aquele dia não existe no outro mês. */
  function setMes(novo: string): void {
    setMesSemFiltro(novo)
    if (novo !== mes) setFiltros((atuais) => ({ ...atuais, dia: null }))
  }

  function recarregar(): void {
    setAtualizacao((numero) => numero + 1)
  }

  function aoSalvar(data: string): void {
    setErro('')
    setAviso('')
    setEmEdicao(null)
    // Vai para o mês do gasto, para ele não parecer ter sumido.
    setMes(data.slice(0, 7))
    recarregar()
  }

  async function excluir(id: number): Promise<void> {
    try {
      const resultado = await window.api.excluirGasto(id)
      setErro(resultado.ok ? '' : resultado.erro)
      if (emEdicao?.id === id) setEmEdicao(null)
    } catch {
      setErro('Não foi possível excluir o gasto.')
    }
    recarregar()
  }

  async function classificar(id: number, classificacao: Classificacao): Promise<void> {
    try {
      const resultado = await window.api.classificarImportada(id, classificacao)
      setErro(resultado.ok ? '' : resultado.erro)
    } catch {
      setErro('Não foi possível mudar a categoria.')
    }
    recarregar()
  }

  /** Serve para escolher o arquivo e para trocar a conta: os dois devolvem uma prévia. */
  async function abrirPrevia(pedido: Promise<EscolhaDeArquivo>): Promise<void> {
    setErro('')
    setAviso('')
    try {
      const resposta = await pedido
      if (!resposta.ok) setErro(resposta.erro)
      else if (resposta.previa) setPrevia(resposta.previa)
    } catch {
      setErro('Não foi possível abrir o arquivo.')
    }
  }

  async function salvarExtrato(transferencias: string[]): Promise<void> {
    try {
      const resposta = await window.api.salvarExtrato(transferencias)
      if (!resposta.ok) {
        setErro(resposta.erro)
        return
      }
      setErro('')
      setAviso(
        `Importação salva. Novos: ${resposta.novos}. Já importados antes: ${resposta.jaImportados}.`
      )
      if (previa?.fim) setMes(previa.fim.slice(0, 7))
      setPrevia(null)
      recarregar()
    } catch {
      setErro('Não foi possível salvar o extrato. Nada foi gravado.')
    }
  }

  function cancelarExtrato(): void {
    window.api.cancelarExtrato()
    setErro('')
    setPrevia(null)
  }

  if (previa) {
    return (
      <main>
        <h1>save-my-money</h1>
        <TelaImportacao
          previa={previa}
          contas={contas}
          categorias={categorias}
          erro={erro}
          aoEscolherConta={(contaId) => abrirPrevia(window.api.escolherContaDoExtrato(contaId))}
          aoSalvar={salvarExtrato}
          aoCancelar={cancelarExtrato}
        />
      </main>
    )
  }

  if (verRegras) {
    return (
      <main>
        <h1>save-my-money</h1>
        <TelaRegras
          categorias={categorias}
          aoVoltar={() => {
            setVerRegras(false)
            // Uma regra nova pode ter dado categoria a gastos do mês.
            recarregar()
          }}
        />
      </main>
    )
  }

  return (
    <main className="tela-principal">
      <header className="cabecalho">
        <h1>save-my-money</h1>
        <div className="acoes">
          <button
            type="button"
            title="Trocar o tema: Sistema, Claro ou Escuro"
            onClick={() => {
              const proxima = PROXIMA_PREFERENCIA[tema]
              escolherTema(proxima)
              setTema(proxima)
            }}
          >
            Tema: {NOME_DA_PREFERENCIA[tema]}
          </button>
          <div className="com-janelinha">
            <button
              type="button"
              aria-expanded={verBackup}
              onClick={() => setVerBackup(!verBackup)}
            >
              Backup
            </button>
            {verBackup && (
              <Janelinha rotulo="Backup" aoFechar={fecharBackup}>
                <JanelaBackup />
              </Janelinha>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setErro('')
              setAviso('')
              setVerRegras(true)
            }}
          >
            Regras de categoria
          </button>
          <button type="button" onClick={() => abrirPrevia(window.api.escolherExtrato())}>
            Importar extrato ou fatura
          </button>
        </div>
      </header>

      <div className="conteudo">
        {/* A key muda ao trocar de gasto, e o React recria o formulário já com os dados dele. */}
        <FormularioGasto
          key={emEdicao?.id ?? 'novo'}
          contas={contas}
          categorias={categorias}
          emEdicao={emEdicao}
          aoSalvar={aoSalvar}
          aoCancelar={() => setEmEdicao(null)}
        />

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        {aviso && (
          <p className="sucesso" role="status">
            {aviso}
          </p>
        )}

        <SeletorMes mes={mes} aoMudar={setMes} />

        {dados?.mes === mes && (
          <>
            {dados.resumo.categorias.length > 0 && (
              <ResumoMes
                resumo={dados.resumo}
                categoriaEscolhida={filtros.categoria}
                aoEscolher={(categoria) => setFiltros({ ...filtros, categoria })}
              />
            )}
            <ListaTransacoes
              mes={mes}
              filtros={filtros}
              aoMudarFiltros={setFiltros}
              contas={contas}
              categorias={categorias}
              transacoes={dados.transacoes}
              idEmEdicao={emEdicao?.id ?? null}
              aoEditar={setEmEdicao}
              aoExcluir={excluir}
              aoClassificar={classificar}
            />
          </>
        )}
      </div>

      {/* Vêm depois no código, mas o CSS os põe em cima (janela estreita) ou ao lado (larga). */}
      <Camaleao />
      <PainelBancos />
    </main>
  )
}

export default App
