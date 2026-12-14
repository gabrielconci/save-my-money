import type { NovaTransacao } from '../banco/transacoes'
import { lerValor } from './lerValor'

type Validacao = { ok: true; gasto: NovaTransacao } | { ok: false; erro: string }

interface Contexto {
  contas: readonly number[]
  categorias: readonly number[]
  hoje: string
}

const DATA_MINIMA = '2000-01-01'
const TAMANHO_MAXIMO_DA_DESCRICAO = 200

function dataExiste(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false
  // O Date transforma 30/02 em 02/03. Se o texto mudou, o dia não existe.
  const lida = new Date(`${data}T00:00:00Z`)
  return !Number.isNaN(lida.getTime()) && lida.toISOString().startsWith(data)
}

/** Confere o que veio da tela. Recebe "unknown" porque os tipos não existem com o app rodando. */
export function validarGasto(dados: unknown, contexto: Contexto): Validacao {
  if (typeof dados !== 'object' || dados === null) return { ok: false, erro: 'Gasto inválido.' }
  const { valor, descricao, contaId, categoriaId, data } = dados as Record<string, unknown>

  const centavos = typeof valor === 'string' ? lerValor(valor) : null
  if (centavos === null) return { ok: false, erro: 'Digite o valor com vírgula.' }
  if (centavos === 0) return { ok: false, erro: 'O valor precisa ser maior que zero.' }

  const texto = typeof descricao === 'string' ? descricao.trim() : ''
  if (texto === '') return { ok: false, erro: 'Escreva uma descrição.' }
  if (texto.length > TAMANHO_MAXIMO_DA_DESCRICAO) {
    return {
      ok: false,
      erro: `A descrição pode ter até ${TAMANHO_MAXIMO_DA_DESCRICAO} caracteres.`
    }
  }

  if (typeof contaId !== 'number' || !contexto.contas.includes(contaId)) {
    return { ok: false, erro: 'Escolha a conta ou o cartão.' }
  }

  if (
    categoriaId !== null &&
    (typeof categoriaId !== 'number' || !contexto.categorias.includes(categoriaId))
  ) {
    return { ok: false, erro: 'Escolha uma categoria da lista.' }
  }

  if (typeof data !== 'string' || !dataExiste(data) || data < DATA_MINIMA) {
    return { ok: false, erro: 'Digite uma data válida.' }
  }
  if (data > contexto.hoje) return { ok: false, erro: 'A data não pode estar no futuro.' }

  return {
    ok: true,
    gasto: { contaId, categoriaId, data, descricao: texto, valorCentavos: -centavos }
  }
}
