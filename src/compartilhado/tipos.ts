// Tipos usados pelo main, pelo preload e pela tela.

export interface Conta {
  id: number
  nome: string
  tipo: 'corrente' | 'cartao'
}

export interface Transacao {
  id: number
  contaId: number
  /** Formato AAAA-MM-DD. */
  data: string
  descricao: string
  /** Inteiro em centavos: saída é negativa e entrada é positiva. */
  valorCentavos: number
}

/** O gasto como foi digitado. O main confere e converte o valor. */
export interface GastoDigitado {
  valor: string
  descricao: string
  contaId: number
  /** Formato AAAA-MM-DD. */
  data: string
}

export type Resultado = { ok: true } | { ok: false; erro: string }

/** Funções que a tela pode chamar em window.api. */
export interface Api {
  listarContas: () => Promise<Conta[]>
  listarTransacoes: () => Promise<Transacao[]>
  criarGasto: (gasto: GastoDigitado) => Promise<Resultado>
  editarGasto: (id: number, gasto: GastoDigitado) => Promise<Resultado>
  excluirGasto: (id: number) => Promise<Resultado>
}
