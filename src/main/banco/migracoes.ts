import type { DatabaseSync } from 'node:sqlite'
import { emTransacao } from './emTransacao'
import { preencherSemCategoria } from './regras'

/** SQL, ou uma função quando a migração precisa de código além do SQL. */
export type Migracao = string | ((banco: DatabaseSync) => void)

const REGRAS_INICIAIS: Record<string, string[]> = {
  Alimentação: ['ifood', 'rappi', 'restaurante', 'padaria', 'lanchonete'],
  Mercado: ['mercado', 'supermercado', 'carrefour', 'assai', 'atacadao', 'pao de acucar'],
  Transporte: ['uber', '99app', 'posto', 'combustivel', 'estacionamento'],
  Saúde: ['farmacia', 'drogasil', 'droga raia', 'pague menos', 'drogaria'],
  Assinaturas: ['netflix', 'spotify', 'youtube premium', 'amazon prime', 'disney', 'hbo'],
  Compras: ['mercado livre', 'shopee', 'amazon', 'magalu', 'shein']
}

// A posição na lista é o número da migração: a primeira é a 1.
// Nunca altere uma migração que já rodou. Para mudar a estrutura, acrescente outra no fim.
export const migracoes: readonly Migracao[] = [
  `
  CREATE TABLE contas (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL CHECK (trim(nome) <> ''),
    tipo TEXT NOT NULL CHECK (tipo IN ('corrente', 'cartao')),
    UNIQUE (nome, tipo)
  ) STRICT;

  CREATE TABLE transacoes (
    id INTEGER PRIMARY KEY,
    conta_id INTEGER NOT NULL REFERENCES contas (id),
    -- date() corrige datas inexistentes; se o resultado mudou, a data era inválida.
    data TEXT NOT NULL CHECK (data IS date(data)),
    descricao TEXT NOT NULL CHECK (trim(descricao) <> ''),
    -- Centavos: saída é negativa e entrada é positiva.
    valor_centavos INTEGER NOT NULL CHECK (valor_centavos <> 0)
  ) STRICT;

  CREATE INDEX transacoes_por_data ON transacoes (data);

  INSERT INTO contas (nome, tipo) VALUES
    ('Nubank', 'corrente'),
    ('Inter', 'corrente'),
    ('Mercado Pago', 'corrente'),
    ('Nubank', 'cartao'),
    ('Inter', 'cartao');
  `,
  `
  CREATE TABLE categorias (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE CHECK (trim(nome) <> '')
  ) STRICT;

  -- NULL significa "sem categoria", como ficam os gastos que já existiam.
  ALTER TABLE transacoes ADD COLUMN categoria_id INTEGER REFERENCES categorias (id);

  INSERT INTO categorias (nome) VALUES
    ('Alimentação'),
    ('Mercado'),
    ('Moradia'),
    ('Transporte'),
    ('Saúde'),
    ('Assinaturas'),
    ('Compras'),
    ('Lazer'),
    ('Educação'),
    ('Outros');
  `,
  `
  -- O código do banco para o lançamento. NULL significa "anotado à mão".
  ALTER TABLE transacoes ADD COLUMN identificador TEXT CHECK (trim(identificador) <> '');

  ALTER TABLE transacoes ADD COLUMN transferencia INTEGER NOT NULL DEFAULT 0
    CHECK (transferencia IN (0, 1));

  -- Impede importar o mesmo lançamento duas vezes. O SQLite aceita vários NULL.
  CREATE UNIQUE INDEX transacoes_importadas ON transacoes (conta_id, identificador);
  `,
  (banco) => {
    banco.exec(`
      CREATE TABLE regras_categoria (
        id INTEGER PRIMARY KEY,
        -- Minúsculo, sem acento e só com letras, números e espaços simples.
        termo TEXT NOT NULL UNIQUE CHECK (
          termo <> '' AND termo = trim(termo) AND termo NOT GLOB '*[^a-z0-9 ]*'
          AND instr(termo, '  ') = 0
        ),
        categoria_id INTEGER NOT NULL REFERENCES categorias (id)
      ) STRICT;
    `)
    const inserir = banco.prepare(
      `INSERT INTO regras_categoria (termo, categoria_id)
       SELECT ?, id FROM categorias WHERE nome = ?`
    )
    for (const [categoria, termos] of Object.entries(REGRAS_INICIAIS)) {
      for (const termo of termos) inserir.run(termo, categoria)
    }
    // O que já foi importado também ganha categoria.
    preencherSemCategoria(banco)
  },
  `
  -- Os bancos do painel. São digitados à mão e não dependem das contas dos extratos.
  CREATE TABLE bancos (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (trim(nome) <> ''),
    nome_das_reservas TEXT NOT NULL CHECK (trim(nome_das_reservas) <> ''),
    -- Centavos. Pode ser negativo, no cheque especial.
    saldo_centavos INTEGER NOT NULL DEFAULT 0,
    -- NULL até o banco ser atualizado pela primeira vez.
    atualizado_em TEXT CHECK (atualizado_em IS date(atualizado_em))
  ) STRICT;

  CREATE TABLE reservas (
    id INTEGER PRIMARY KEY,
    -- Apagar o banco apaga as reservas dele.
    banco_id INTEGER NOT NULL REFERENCES bancos (id) ON DELETE CASCADE,
    nome TEXT NOT NULL COLLATE NOCASE CHECK (trim(nome) <> ''),
    tipo TEXT NOT NULL CHECK (tipo IN ('reserva', 'investimento')),
    valor_centavos INTEGER NOT NULL CHECK (valor_centavos >= 0),
    UNIQUE (banco_id, nome)
  ) STRICT;

  INSERT INTO bancos (nome, nome_das_reservas) VALUES
    ('Nubank', 'Caixinhas'),
    ('Inter', 'Porquinhos'),
    ('Mercado Pago', 'Cofrinhos');
  `
]

export function lerVersao(banco: DatabaseSync): number {
  return Number(banco.prepare('PRAGMA user_version').get()?.user_version)
}

export function migrar(banco: DatabaseSync, lista: readonly Migracao[] = migracoes): void {
  const versaoAtual = lerVersao(banco)

  if (versaoAtual > lista.length) {
    throw new Error('O banco foi criado por uma versão mais nova do app.')
  }

  for (let versao = versaoAtual + 1; versao <= lista.length; versao++) {
    // A estrutura e o número da versão mudam juntos, ou nada muda.
    emTransacao(banco, () => {
      const migracao = lista[versao - 1]
      if (typeof migracao === 'string') banco.exec(migracao)
      else migracao(banco)
      banco.exec(`PRAGMA user_version = ${versao}`)
    })
  }
}
