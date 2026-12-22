import { useState } from 'react'

// O camaleão é um desenho em SVG: formas e curvas descritas com números, numa área de 200 por
// 200. As cores e as animações ficam no camaleao.css. Cada estado tem a sua cena.

export type EstadoCamaleao = 'verde' | 'amarelo' | 'vermelho'

const ORDEM: EstadoCamaleao[] = ['verde', 'amarelo', 'vermelho']

const FRASE: Record<EstadoCamaleao, string> = {
  verde: 'Tudo em equilíbrio.',
  amarelo: 'Em alerta, de olho nos gastos.',
  vermelho: 'O mês está com febre.'
}

const DESCRICAO: Record<EstadoCamaleao, string> = {
  verde: 'Camaleão verde, meditando equilibrado no rabo enrolado.',
  amarelo: 'Camaleão amarelo, em alerta, escondido atrás de um arbusto.',
  vermelho: 'Camaleão vermelho, com febre e um termômetro na boca.'
}

/** Cabeça de frente, com a crista pontuda em cima. O queixo fica em y = 104. */
const CABECA =
  'M100 18 C108 26 116 36 124 46 C138 52 146 64 144 76 C142 90 128 102 100 104 ' +
  'C72 102 58 90 56 76 C54 64 62 52 76 46 C84 36 92 26 100 18 Z'

type JeitoDoOlho = 'aberto' | 'fechado' | 'cansado'

interface PropsDoOlho {
  x: number
  y: number
  jeito: JeitoDoOlho
  /** Classe da pupila, para cada olho olhar para um lado. */
  classe?: string
}

/** O olho do camaleão é uma torre redonda, com a pupila pequena no meio. */
function Olho({ x, y, jeito, classe = '' }: PropsDoOlho): React.JSX.Element {
  const pupilaY = jeito === 'cansado' ? y + 4 : y
  return (
    <g>
      <circle className="pele" cx={x} cy={y} r={15} />
      <circle className="anel" cx={x} cy={y} r={9.5} />
      {jeito === 'fechado' ? (
        <path className="traco" d={`M${x - 8} ${y - 1} Q${x} ${y + 6} ${x + 8} ${y - 1}`} />
      ) : (
        <g className={classe}>
          <circle className="pupila" cx={x} cy={pupilaY} r={5} />
          <circle className="reflexo" cx={x - 1.7} cy={pupilaY - 1.8} r={1.6} />
        </g>
      )}
      {jeito === 'cansado' && (
        // A pálpebra caída cobre a metade de cima do olho.
        <path className="palpebra" d={`M${x - 15} ${y} A15 15 0 0 1 ${x + 15} ${y} Z`} />
      )}
    </g>
  )
}

interface PropsDaCabeca {
  olhos: JeitoDoOlho
  classeOlhoEsquerdo?: string
  classeOlhoDireito?: string
  /** A boca e o que mais aparecer no rosto. */
  children?: React.ReactNode
}

function Cabeca({
  olhos,
  classeOlhoEsquerdo,
  classeOlhoDireito,
  children
}: PropsDaCabeca): React.JSX.Element {
  return (
    <g>
      <path className="pele" d={CABECA} />
      <path className="crista" d="M100 24 C94 34 87 42 79 49 M100 24 C106 34 113 42 121 49" />
      <circle className="mancha" cx="91" cy="58" r="3" />
      <circle className="mancha" cx="110" cy="55" r="2.4" />
      <circle className="mancha" cx="103" cy="67" r="1.8" />
      <ellipse className="bochecha" cx="75" cy="89" rx="6" ry="3.2" />
      <ellipse className="bochecha" cx="125" cy="89" rx="6" ry="3.2" />
      <circle className="narina" cx="95" cy="82" r="1.3" />
      <circle className="narina" cx="105" cy="82" r="1.3" />
      <Olho x={60} y={72} jeito={olhos} classe={classeOlhoEsquerdo} />
      <Olho x={140} y={72} jeito={olhos} classe={classeOlhoDireito} />
      {children}
    </g>
  )
}

/** Rabo enrolado: o contorno escuro por baixo e a pele por cima. */
function Rabo({ d }: { d: string }): React.JSX.Element {
  return (
    <g>
      <path className="rabo-contorno" d={d} />
      <path className="rabo-pele" d={d} />
      <path className="rabo-listras" d={d} />
    </g>
  )
}

/** Braço ou perna desenhado como um traço grosso. */
function Membro({ d }: { d: string }): React.JSX.Element {
  return (
    <g>
      <path className="membro-contorno" d={d} />
      <path className="membro-pele" d={d} />
    </g>
  )
}

/** Mão de camaleão: os dedos ficam juntos em dois grupos, como uma luva partida ao meio. */
function Mao({ x, y }: { x: number; y: number }): React.JSX.Element {
  return (
    <g>
      <circle className="pele" cx={x - 3.2} cy={y} r={4.2} />
      <circle className="pele" cx={x + 3.2} cy={y} r={4.2} />
    </g>
  )
}

interface PropsDaFolha {
  x: number
  y: number
  giro: number
  clara: boolean
}

function Folha({ x, y, giro, clara }: PropsDaFolha): React.JSX.Element {
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro})`}>
      <path
        className={clara ? 'folha-clara' : 'folha-escura'}
        d="M-9 0 C-5 -6 5 -6 9 0 C5 6 -5 6 -9 0 Z"
      />
      <path className="nervura" d="M-7 0 L7 0" />
    </g>
  )
}

/** Estrelinha de quatro pontas. O atraso faz cada uma brilhar num momento. */
function Brilho({ x, y, atraso }: { x: number; y: number; atraso: string }): React.JSX.Element {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        className="brilho"
        style={{ animationDelay: atraso }}
        d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z"
      />
    </g>
  )
}

/** Verde: em pé, equilibrado no rabo enrolado como uma mola, meditando como um monge. */
function Meditando(): React.JSX.Element {
  return (
    <g className="cena">
      <circle className="onda" cx="100" cy="112" r="74" />
      <circle className="onda" cx="100" cy="112" r="74" style={{ animationDelay: '-2s' }} />
      <ellipse className="sombra-no-chao" cx="102" cy="198" rx="20" ry="3.5" />

      <g className="equilibrio">
        {/* O rabo sai do corpo, desce e enrola embaixo dele, como uma mola. */}
        <Rabo d="M114 150 C121 158 120 168 118 178 A16 16 0 1 1 102 162 A11 11 0 0 1 102 184 A7 7 0 0 1 102 170 A3.5 3.5 0 0 1 102 177" />
        <g className="respiracao">
          <path
            className="pele"
            d="M70 112 C62 126 64 150 74 158 C84 166 116 166 126 158 C136 150 138 126 130 112 C122 94 78 94 70 112 Z"
          />
          <ellipse className="barriga" cx="100" cy="136" rx="15" ry="19" />
          <path
            className="listra"
            d="M89 128 Q100 131 111 128 M88 138 Q100 141 112 138 M90 148 Q100 151 110 148"
          />
          <circle className="mancha" cx="77" cy="128" r="2.6" />
          <circle className="mancha" cx="124" cy="132" r="2.2" />

          {/* Pernas cruzadas, como na posição de lótus. */}
          <ellipse
            className="pele"
            cx="86"
            cy="158"
            rx="17"
            ry="7.5"
            transform="rotate(8 86 158)"
          />
          <ellipse
            className="pele"
            cx="114"
            cy="158"
            rx="17"
            ry="7.5"
            transform="rotate(-8 114 158)"
          />
          <Mao x={111} y={153} />
          <Mao x={89} y={153} />

          {/* Braços dobrados e as mãos juntas na frente do peito. */}
          <Membro d="M78 114 C68 124 70 136 82 132 C88 130 93 126 97 122" />
          <Membro d="M122 114 C132 124 130 136 118 132 C112 130 107 126 103 122" />
          <path className="pele" d="M96 130 C92 123 94 113 100 108 C106 113 108 123 104 130 Z" />
          <path className="traco" d="M100 111 L100 129" />

          <Cabeca olhos="fechado">
            <path className="traco" d="M86 92 Q100 99 114 92" />
          </Cabeca>
        </g>
      </g>

      <Brilho x={30} y={60} atraso="0s" />
      <Brilho x={170} y={46} atraso="-1s" />
      <Brilho x={164} y={134} atraso="-2s" />
      <Brilho x={38} y={146} atraso="-0.5s" />
    </g>
  )
}

const FOLHAS_DO_ARBUSTO: PropsDaFolha[] = [
  { x: 30, y: 162, giro: -30, clara: true },
  { x: 50, y: 140, giro: -20, clara: false },
  { x: 70, y: 168, giro: 10, clara: true },
  { x: 92, y: 140, giro: -10, clara: true },
  { x: 112, y: 160, giro: 20, clara: false },
  { x: 132, y: 136, giro: 25, clara: true },
  { x: 152, y: 162, giro: -15, clara: false },
  { x: 168, y: 142, giro: 30, clara: true },
  { x: 44, y: 184, giro: 5, clara: false },
  { x: 122, y: 184, giro: -5, clara: true },
  { x: 86, y: 188, giro: 15, clara: false },
  { x: 162, y: 184, giro: -25, clara: true }
]

// Folhas em cima da linha do arbusto, para ele não parecer um monte liso.
const FOLHAS_DA_BEIRADA: PropsDaFolha[] = [
  { x: 13, y: 160, giro: -60, clara: true },
  { x: 40, y: 131, giro: -40, clara: false },
  { x: 58, y: 119, giro: -15, clara: true },
  { x: 142, y: 119, giro: 15, clara: true },
  { x: 160, y: 131, giro: 40, clara: false },
  { x: 187, y: 160, giro: 60, clara: true }
]

// Manchas em forma de folha que aparecem na cabeça quando ele se camufla.
const FOLHAS_DA_CAMUFLAGEM: PropsDaFolha[] = [
  { x: 84, y: 56, giro: -20, clara: false },
  { x: 116, y: 52, giro: 25, clara: true },
  { x: 121, y: 86, giro: 10, clara: false },
  { x: 80, y: 88, giro: -10, clara: true },
  { x: 100, y: 40, giro: 0, clara: true }
]

/** Amarelo: em alerta, espiando por trás de um arbusto da mesma cor, para se camuflar. */
function Escondido(): React.JSX.Element {
  return (
    <g className="cena">
      <g className="exclamacao">
        <rect className="sinal" x="153" y="12" width="9" height="24" rx="4.5" />
        <circle className="sinal" cx="157.5" cy="45" r="5" />
      </g>

      <Rabo d="M162 168 C180 170 191 158 187 146 C183 136 169 138 169 148 C169 154 177 156 179 150" />

      <g className="espiar">
        <Cabeca
          olhos="aberto"
          classeOlhoEsquerdo="pupila-esquerda"
          classeOlhoDireito="pupila-direita"
        >
          <g className="camuflagem">
            {FOLHAS_DA_CAMUFLAGEM.map((folha) => (
              <Folha key={`${folha.x}-${folha.y}`} {...folha} />
            ))}
          </g>
          <path className="traco" d="M90 93 Q95 89 100 93 Q105 97 110 93" />
        </Cabeca>
      </g>

      <g className="arbusto">
        <path
          className="moita"
          d="M8 198 C0 172 12 148 36 146 C36 122 62 110 80 122 C88 116 112 116 120 122 C138 110 164 122 164 146 C188 148 200 172 192 198 Z"
        />
        {[...FOLHAS_DO_ARBUSTO, ...FOLHAS_DA_BEIRADA].map((folha) => (
          <Folha key={`${folha.x}-${folha.y}`} {...folha} />
        ))}
      </g>

      {/* As mãos seguram a beira do arbusto. */}
      <Mao x={80} y={121} />
      <Mao x={120} y={121} />
    </g>
  )
}

/** Vermelho: com febre, termômetro na boca, bolsa de gelo na cabeça e tremendo. */
function ComFebre(): React.JSX.Element {
  return (
    <g className="cena">
      <path className="calor" d="M36 58 Q42 50 36 42 Q30 34 36 26" />
      <path
        className="calor"
        d="M164 54 Q170 46 164 38 Q158 30 164 22"
        style={{ animationDelay: '-1.3s' }}
      />
      <ellipse className="sombra-no-chao" cx="100" cy="196" rx="44" ry="4.5" />

      <g transform="translate(0 4)">
        <g className="tremor">
          <Rabo d="M124 172 C142 184 168 182 172 166 C176 152 160 146 154 156 C150 164 158 170 164 164" />
          <path
            className="pele"
            d="M70 118 C62 134 62 162 72 172 C82 182 118 182 128 172 C138 162 138 134 130 118 C122 106 78 106 70 118 Z"
          />
          <ellipse className="barriga" cx="100" cy="146" rx="16" ry="22" />
          <path
            className="listra"
            d="M88 136 Q100 139 112 136 M87 148 Q100 151 113 148 M89 160 Q100 163 111 160"
          />

          {/* Pés para a frente, sentado no chão. */}
          <Mao x={80} y={183} />
          <Mao x={120} y={183} />

          {/* Braços abraçando a barriga, de frio. */}
          <Membro d="M76 124 C66 140 76 154 96 152" />
          <Membro d="M124 124 C134 140 124 156 104 156" />
          <Mao x={97} y={152} />
          <Mao x={103} y={156} />

          <g transform="rotate(-6 100 104)">
            <Cabeca olhos="cansado">
              <ellipse className="boca" cx="106" cy="95" rx="5.5" ry="4.5" />
              <g transform="rotate(22 106 95)">
                <g className="termometro">
                  <rect className="vidro" x="105" y="91" width="42" height="8" rx="4" />
                  <rect className="mercurio" x="107" y="93.5" width="34" height="3" rx="1.5" />
                  <path
                    className="marcas"
                    d="M118 91 v2.5 M124 91 v2.5 M130 91 v2.5 M136 91 v2.5"
                  />
                </g>
              </g>
            </Cabeca>
            <g className="gelo">
              <path
                className="bolsa"
                d="M78 22 C76 8 92 0 100 4 C108 0 124 8 122 22 C114 29 86 29 78 22 Z"
              />
              <rect className="tampa" x="95" y="-4" width="10" height="9" rx="2" />
            </g>
            <g transform="translate(140 44)">
              <path
                className="gota"
                d="M0 -6 C3 -2 5 1 5 3.5 C5 6.5 2.6 8.5 0 8.5 C-2.6 8.5 -5 6.5 -5 3.5 C-5 1 -3 -2 0 -6 Z"
              />
            </g>
          </g>
        </g>
      </g>
    </g>
  )
}

/**
 * O mascote do app. O estado vai mostrar como está o seu dinheiro. Por enquanto (1.10a), um
 * clique nele troca o estado, para ver os três. No 1.10b, quem escolhe é a regra da cor.
 */
function Camaleao(): React.JSX.Element {
  const [estado, setEstado] = useState<EstadoCamaleao>('verde')

  function proximo(): void {
    setEstado((atual) => ORDEM[(ORDEM.indexOf(atual) + 1) % ORDEM.length])
  }

  return (
    <section className="cartao cartao-camaleao" aria-label="Camaleão">
      <button
        type="button"
        className="camaleao-botao"
        title="Ver o próximo estado"
        onClick={proximo}
      >
        <svg
          className={`camaleao ${estado}`}
          viewBox="0 0 200 200"
          role="img"
          aria-label={DESCRICAO[estado]}
        >
          {estado === 'verde' && <Meditando />}
          {estado === 'amarelo' && <Escondido />}
          {estado === 'vermelho' && <ComFebre />}
        </svg>
      </button>
      <p className="frase-do-camaleao" aria-live="polite">
        {FRASE[estado]}
      </p>
      <p className="suave dica-do-camaleao">
        Por enquanto, clique nele para ver os outros estados.
      </p>
    </section>
  )
}

export default Camaleao
