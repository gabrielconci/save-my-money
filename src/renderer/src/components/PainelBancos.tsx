import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PainelBancos as DadosDoPainel } from '../../../compartilhado/tipos'
import { formatarValor } from '../formatar'
import CartaoBanco, { Linha } from './CartaoBanco'
import FormularioBanco from './FormularioBanco'

/** Rola a fila até o cartão da posição pedida. O cartão encaixa no lugar com uma animação. */
function rolarAte(fila: HTMLDivElement | null, posicao: number): void {
  fila?.scrollTo({ left: posicao * fila.clientWidth, behavior: 'smooth' })
}

/** O primeiro cartão: o saldo de todos os bancos e, se quiser ver, o resto do patrimônio. */
function CartaoTotal({ painel }: { painel: DadosDoPainel }): React.JSX.Element {
  const [aberto, setAberto] = useState(false)

  return (
    <>
      <h3>Total dos bancos</h3>

      <div>
        <p className="suave">Saldo em conta</p>
        <p className={painel.saldoCentavos < 0 ? 'saldo negativo' : 'saldo'}>
          {formatarValor(painel.saldoCentavos)}
        </p>
      </div>

      <button
        type="button"
        className="ver-mais"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
      >
        {aberto ? 'Esconder reservas e investimentos ▴' : 'Ver reservas e investimentos ▾'}
      </button>

      {aberto && (
        <div className="detalhes">
          <Linha nome="Reservas" centavos={painel.reservasCentavos} />
          <Linha nome="Investimentos" centavos={painel.investidoCentavos} />
          <Linha className="destaque" nome="Patrimônio" centavos={painel.patrimonioCentavos} />
          <p className="suave">Patrimônio é tudo junto: saldo, reservas e investimentos.</p>
        </div>
      )}
    </>
  )
}

/**
 * Painel com os bancos, em cartões que passam para o lado: Total, um por banco e Novo banco.
 * Os valores são digitados por você. As somas vêm prontas do main.
 */
function PainelBancos(): React.JSX.Element {
  const [painel, setPainel] = useState<DadosDoPainel | null>(null)
  const [erro, setErro] = useState('')
  // Posição do cartão que aparece: 0 é o Total.
  const [atual, setAtual] = useState(0)
  const [emEdicao, setEmEdicao] = useState<number | null>(null)
  // Aumentar este número faz o efeito abaixo buscar os bancos de novo.
  const [atualizacao, setAtualizacao] = useState(0)
  const fila = useRef<HTMLDivElement>(null)
  // Depois de criar ou apagar um banco, para onde ir quando a lista nova aparecer.
  const destino = useRef<'total' | 'ultimo-banco' | null>(null)

  useEffect(() => {
    let ignorar = false
    window.api
      .listarBancos()
      .then((novo) => {
        if (ignorar) return
        setPainel(novo)
        setErro('')
      })
      .catch(() => {
        if (!ignorar) setErro('Não foi possível carregar os bancos.')
      })
    return () => {
      ignorar = true
    }
  }, [atualizacao])

  function recarregar(): void {
    setAtualizacao((numero) => numero + 1)
  }

  const nomes = painel
    ? ['Total dos bancos', ...painel.bancos.map(({ nome }) => nome), 'Novo banco']
    : []
  const ultimo = nomes.length - 1
  // Enquanto um banco é editado, a fila fica parada, para um gesto sem querer não tirar o
  // formulário da frente.
  const travada = emEdicao !== null

  /** Ao arrastar ou ao clicar nas setas, a fila rola. A posição sai do quanto ela rolou. */
  function aoRolar(): void {
    const elemento = fila.current
    if (!elemento || elemento.clientWidth === 0) return
    setAtual(Math.round(elemento.scrollLeft / elemento.clientWidth))
  }

  // A fila fica com a altura do cartão que aparece. Sem isso, todos teriam a altura do maior, e
  // o Total ficaria com um buraco embaixo.
  useLayoutEffect(() => {
    const elemento = fila.current
    const cartao = elemento?.children[atual]
    if (!elemento || !(cartao instanceof HTMLElement)) return
    const ajustar = (): void => {
      elemento.style.height = `${cartao.offsetHeight}px`
    }
    ajustar()
    const observador = new ResizeObserver(ajustar)
    observador.observe(cartao)
    return () => observador.disconnect()
  }, [atual, painel])

  // Com a lista nova já na tela, vai para o banco criado ou volta para o Total.
  useLayoutEffect(() => {
    if (!painel || destino.current === null) return
    rolarAte(fila.current, destino.current === 'total' ? 0 : painel.bancos.length)
    destino.current = null
  }, [painel])

  return (
    <aside className="cartao painel-bancos" aria-label="Bancos">
      <div className="titulo-do-cartao">
        <h2>Bancos</h2>
        {painel && (
          <div className="setas">
            <button
              type="button"
              aria-label="Cartão anterior"
              disabled={travada || atual === 0}
              onClick={() => rolarAte(fila.current, atual - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Próximo cartão"
              disabled={travada || atual >= ultimo}
              onClick={() => rolarAte(fila.current, atual + 1)}
            >
              ›
            </button>
          </div>
        )}
      </div>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {painel && (
        <>
          <div ref={fila} className={travada ? 'fila travada' : 'fila'} onScroll={aoRolar}>
            {/* inert: o que está fora da tela não recebe o cursor nem o Tab. */}
            <section className="pagina" aria-label={nomes[0]} inert={atual !== 0}>
              <CartaoTotal painel={painel} />
            </section>

            {painel.bancos.map((banco, indice) => (
              <section
                key={banco.id}
                className="pagina"
                aria-label={banco.nome}
                inert={atual !== indice + 1}
              >
                <CartaoBanco
                  banco={banco}
                  editando={emEdicao === banco.id}
                  aoEditar={() => setEmEdicao(banco.id)}
                  aoCancelar={() => setEmEdicao(null)}
                  aoSalvar={() => {
                    setEmEdicao(null)
                    recarregar()
                  }}
                  aoApagar={() => {
                    setEmEdicao(null)
                    destino.current = 'total'
                    recarregar()
                  }}
                />
              </section>
            ))}

            <section className="pagina" aria-label="Novo banco" inert={atual !== ultimo}>
              <FormularioBanco
                banco={null}
                aoSalvar={() => {
                  destino.current = 'ultimo-banco'
                  recarregar()
                }}
              />
            </section>
          </div>

          <div className="pontos">
            {nomes.map((nome, indice) => (
              <button
                key={indice}
                type="button"
                title={nome}
                aria-label={nome}
                aria-current={indice === atual}
                disabled={travada}
                onClick={() => rolarAte(fila.current, indice)}
              />
            ))}
          </div>
        </>
      )}
    </aside>
  )
}

export default PainelBancos
