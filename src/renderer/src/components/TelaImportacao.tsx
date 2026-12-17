import { useState } from 'react'
import type { Categoria, Conta, ItemDaPrevia, PreviaImportacao } from '../../../compartilhado/tipos'
import { formatarData, formatarValor, nomeDaConta } from '../formatar'

interface Props {
  previa: PreviaImportacao
  contas: Conta[]
  categorias: Categoria[]
  erro: string
  aoEscolherConta: (contaId: number) => void
  /** Recebe os identificadores dos lançamentos marcados como transferência. */
  aoSalvar: (transferencias: string[]) => Promise<void>
  aoCancelar: () => void
}

function TelaImportacao({
  previa,
  contas,
  categorias,
  erro,
  aoEscolherConta,
  aoSalvar,
  aoCancelar
}: Props): React.JSX.Element {
  const [transferencias, setTransferencias] = useState(
    () =>
      new Set(previa.itens.filter((item) => item.transferencia).map((item) => item.identificador))
  )
  const [salvando, setSalvando] = useState(false)

  const conta = contas.find(({ id }) => id === previa.contaId)
  const novos = previa.itens.filter(({ situacao }) => situacao === 'novo')
  const parecidos = novos.filter(({ pareceAnotacao }) => pareceAnotacao).length

  function alternar(identificador: string): void {
    const novas = new Set(transferencias)
    if (!novas.delete(identificador)) novas.add(identificador)
    setTransferencias(novas)
  }

  /** A categoria que será salva. Transferência, entrada e o que já foi importado não mudam. */
  function categoriaDe(item: ItemDaPrevia): string {
    if (item.situacao === 'importado') return ''
    if (transferencias.has(item.identificador) || item.valorCentavos > 0) return ''
    return categorias.find(({ id }) => id === item.categoriaId)?.nome ?? 'Sem categoria'
  }

  async function salvar(): Promise<void> {
    setSalvando(true)
    await aoSalvar([...transferencias])
    setSalvando(false)
  }

  return (
    <>
      <section
        className="cartao"
        aria-label={previa.fatura ? 'Resumo da fatura' : 'Resumo do extrato'}
      >
        <h2>{previa.fatura ? 'Conferir fatura' : 'Conferir extrato'}</h2>

        <dl className="dados-do-extrato">
          <div>
            <dt>Arquivo</dt>
            <dd>{previa.nomeArquivo}</dd>
          </div>
          <div>
            <dt>Conta</dt>
            <dd>
              {previa.contaTravada ? (
                conta && nomeDaConta(conta)
              ) : (
                <select
                  aria-label="Conta do extrato"
                  value={previa.contaId ?? ''}
                  onChange={(evento) => aoEscolherConta(Number(evento.target.value))}
                >
                  <option value="" disabled>
                    Escolha
                  </option>
                  {contas
                    .filter(({ tipo }) => tipo === 'corrente')
                    .map((opcao) => (
                      <option key={opcao.id} value={opcao.id}>
                        {nomeDaConta(opcao)}
                      </option>
                    ))}
                </select>
              )}
            </dd>
          </div>
          {previa.fatura && (
            <>
              <div>
                <dt>Vencimento</dt>
                <dd>{formatarData(previa.fatura.vencimento)}</dd>
              </div>
              <div>
                <dt>Total a pagar</dt>
                <dd>{formatarValor(previa.fatura.totalCentavos)}</dd>
              </div>
            </>
          )}
          {previa.inicio && previa.fim && (
            <div>
              <dt>Lançamentos de</dt>
              <dd>
                {formatarData(previa.inicio)} a {formatarData(previa.fim)}
              </dd>
            </div>
          )}
          <div>
            <dt>Entradas</dt>
            <dd className="entrada">{formatarValor(previa.entradasCentavos)}</dd>
          </div>
          <div>
            <dt>Saídas</dt>
            <dd>{formatarValor(previa.saidasCentavos)}</dd>
          </div>
        </dl>

        {previa.fatura ? (
          <p className="suave">
            A soma dos lançamentos confere com o total da fatura. Pagamentos e movimentos de dívida
            antiga já vêm marcados como transferência, para não contar duas vezes.
          </p>
        ) : (
          <p className="suave">
            Compare as entradas e saídas com o app do banco. Marque como transferência o que só
            mudou de conta, para não contar como gasto nem renda.
          </p>
        )}

        {parecidos > 0 && (
          <p className="aviso">
            {parecidos === 1
              ? '1 lançamento parece com uma anotação sua.'
              : `${parecidos} lançamentos parecem com anotações suas.`}{' '}
            Se for o mesmo gasto, exclua a anotação depois de salvar, para não contar duas vezes.
          </p>
        )}

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <div className="acoes">
          <button
            type="button"
            className="principal"
            disabled={salvando || novos.length === 0 || previa.contaId === null}
            onClick={salvar}
          >
            {novos.length === 0 ? 'Nada novo para salvar' : `Salvar novos (${novos.length})`}
          </button>
          <button type="button" disabled={salvando} onClick={aoCancelar}>
            Cancelar
          </button>
        </div>
      </section>

      {previa.itens.length === 0 ? (
        <p className="suave">O arquivo não tem lançamentos.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Descrição</th>
              <th>Categoria</th>
              <th className="valor">Valor</th>
              <th>Transferência</th>
            </tr>
          </thead>
          <tbody>
            {previa.itens.map((item) => (
              <tr
                key={item.identificador}
                className={item.situacao === 'importado' ? 'ja-importado' : ''}
              >
                <td>{formatarData(item.data)}</td>
                <td className="descricao">
                  {item.descricao}
                  {item.pareceAnotacao && (
                    <span className="aviso">Parece com uma anotação sua</span>
                  )}
                </td>
                <td>{categoriaDe(item)}</td>
                <td className={item.valorCentavos > 0 ? 'valor entrada' : 'valor'}>
                  {formatarValor(item.valorCentavos)}
                </td>
                <td>
                  {item.situacao === 'importado' ? (
                    'Já importado'
                  ) : (
                    <input
                      type="checkbox"
                      aria-label={`Transferência: ${item.descricao}`}
                      checked={transferencias.has(item.identificador)}
                      onChange={() => alternar(item.identificador)}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

export default TelaImportacao
