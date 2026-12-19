<p align="center">
  <img src="docs/img/logo.png" alt="ÉTER" width="460">
</p>

<p align="center">
  <b>Sintetizador modular para desktop, com alma ambient.</b><br>
  67 módulos · 10 patches de demonstração · cabos que balançam
</p>

<p align="center">
  <img src="docs/img/demo-paisagem.png" alt="Patch PAISAGEM aberto no ÉTER, com 20 módulos e 24 cabos">
</p>

O **ÉTER** é um rack modular na tela: você escolhe os módulos, puxa cabos entre eles e o som aparece. Dá para fazer drones e paisagens, batidas, sequências no estilo Berlim, sinos, texturas lo-fi ou deixar sistemas caóticos tocarem sozinhos.

- **Tudo se conecta com tudo.** Áudio, modulação, notas e gatilhos passam pelos mesmos cabos.
- **Tudo é modulável.** Os knobs e chaves têm uma mini-porta de CV própria, com profundidade ajustável na roda do mouse.
- **Tudo se mexe.** Quase todo módulo tem um display que mostra o que está acontecendo dentro dele.

## Módulos

| Categoria | Módulos |
|---|---|
| [**Ritmo**](#ritmo) | CLOCK · EUCLID · SEQ-8 · TURING · MOEDA · DIVISOR · TOPO |
| [**Percussão**](#percussão) | BATERIA · BUMBO · CAIXA · PRATOS · METAL |
| [**Fontes**](#fontes) | VCO · MACRO · CHOIR · GOTAS · RESSOA · NOISE |
| [**Modulação**](#modulação) | LFO · MARÉ · ENV · ADSR · FUNÇÃO · SLEW · S&H · QUANT · ACORDES · ATN · LÓGICA · CHAVE · SEGUIDOR |
| [**Caos**](#caos) | LORENZ · AUTÔMATO · LOGÍSTICO · QUIQUE |
| [**Som**](#som) | VCF · LADDER · VCA · LPG · DOBRA · RING · VOGAL · BODE |
| [**Mixagem**](#mixagem) | MIX · MESA · EQ-3 · COMPRESSOR · SIDECHAIN · LIMITER · SATURA · ESTÉREO · XFADE |
| [**Efeitos**](#efeitos) | ECHO · CATEDRAL · NÉVOA · ENSEMBLE · FASER · REPETE · POEIRA |
| [**Visual**](#visual) | SCOPE · VETOR · ESPECTRO · CASCATA · FITA · FASE · MANDALA |
| [**Saída**](#saída) | SAÍDA |

### Ritmo

Quem decide *quando* as coisas acontecem.

![Módulos de ritmo](docs/img/cat-ritmo.png)

| Módulo | O que faz |
|---|---|
| **CLOCK** | O pulso do patch, de 20 a 240 BPM, com saídas ×4, ×2, ×1, ÷2 e ÷4 |
| **EUCLID** | Distribui pulsos por até 16 passos em ritmos euclidianos, com rotação e chance de falhar |
| **SEQ-8** | Sequenciador de 8 passos com escala, glide e direção (frente, trás, vai e volta, aleatório) |
| **TURING** | Melodia aleatória em loop: o knob MUDANÇA vai do loop travado à mutação constante |
| **MOEDA** | Cara ou coroa: manda cada gatilho para A ou B, com a chance que você escolher |
| **DIVISOR** | Divide o clock por 2, 3, 4, 5, 6, 8 e 16 ao mesmo tempo |
| **TOPO** | Mapa de padrões de bateria: ande em X/Y para transformar o groove e ajuste a densidade de cada voz |

### Percussão

![Módulos de percussão](docs/img/cat-percussao.png)

| Módulo | O que faz |
|---|---|
| **BATERIA** | Drum machine completa: 6 vozes, 16 passos, swing, variação e saídas separadas de som e gatilho |
| **BUMBO** | Bumbo sintetizado com punch, queda de afinação, clique e drive |
| **CAIXA** | Caixa com corpo afinável e esteira de ruído |
| **PRATOS** | Chimbal metálico, aberto e fechado |
| **METAL** | Percussão FM: sinos, chapas e sons inarmônicos |

### Fontes

De onde o som nasce.

![Módulos de fontes](docs/img/cat-fontes.png)

| Módulo | O que faz |
|---|---|
| **VCO** | Oscilador que passa de seno a triângulo, serra e quadrada sem degraus, com FM e sub |
| **MACRO** | Oito osciladores em um: analógico, dobra, FM, vogal, aditivo, corda, fase e ruído |
| **CHOIR** | Drone de 6 vozes que já sai em acorde, com desafinação e deriva lenta |
| **GOTAS** | Chuva de notas na escala escolhida, espalhadas pelo estéreo |
| **RESSOA** | Ressonador modal: vai da corda ao sino, tocado por gatilho ou por qualquer áudio |
| **NOISE** | Ruído branco, rosa e vermelho, mais uma saída de valores aleatórios |

### Modulação

O que faz o resto se mover.

![Módulos de modulação](docs/img/cat-modulacao.png)

| Módulo | O que faz |
|---|---|
| **LFO** | Oscilador lento com 5 formas e uma saída aleatória suave |
| **MARÉ** | LFO de 4 fases (0°, 90°, 180°, 270°), para mover várias coisas em círculo |
| **ENV** | Envelope simples de ataque e soltura, que também pode rodar em loop |
| **ADSR** | O envelope clássico, com saída invertida |
| **FUNÇÃO** | Gerador de rampas: vira envelope, LFO ou suavizador, com curva ajustável |
| **SLEW** | Arredonda mudanças bruscas, com tempos separados para subir e descer |
| **S&H** | Captura um valor a cada gatilho; sem nada na entrada, sorteia um |
| **QUANT** | Encaixa qualquer sinal nas notas de uma escala |
| **ACORDES** | Uma nota entra, quatro saem em harmonia, com inversões |
| **ATN** | Atenua, inverte e desloca um sinal |
| **LÓGICA** | Combina dois sinais: AND, OR, XOR, NOT, máximo e mínimo |
| **CHAVE** | Alterna entre 4 entradas, à mão ou no clock |
| **SEGUIDOR** | Transforma o volume de um som em modulação e gatilho |

### Caos

Sistemas com vontade própria.

![Módulos de caos](docs/img/cat-caos.png)

| Módulo | O que faz |
|---|---|
| **LORENZ** | O atrator da borboleta: três modulações que nunca se repetem, mas se relacionam |
| **AUTÔMATO** | Autômato celular com 256 regras, que gera 4 ritmos e modulação |
| **LOGÍSTICO** | Mapa logístico: gire o R para ir da repetição ao caos |
| **QUIQUE** | Uma bola quicando: cada batida no chão é um gatilho, cada vez mais rápido |

### Som

Filtros, amplificadores e deformadores.

![Módulos de som](docs/img/cat-som.png)

| Módulo | O que faz |
|---|---|
| **VCF** | Filtro que desliza entre passa-baixa, passa-banda e passa-alta |
| **LADDER** | Filtro encorpado de 24 dB com drive e três saídas |
| **VCA** | Controle de volume por modulação |
| **LPG** | Low-pass gate com resposta de vactrol: cada "ping" soa orgânico, como madeira |
| **DOBRA** | Wavefolder: dobra a onda sobre si mesma e cria harmônicos |
| **RING** | Modulação em anel entre dois sons, ou com o oscilador interno |
| **VOGAL** | Filtro formante que faz qualquer som "falar" A, E, I, O, U |
| **BODE** | Deslocador de frequência, para sons metálicos e espirais infinitas |

### Mixagem

![Módulos de mixagem](docs/img/cat-mixagem.png)

| Módulo | O que faz |
|---|---|
| **MIX** | Quatro canais com volume e pan |
| **MESA** | Seis canais com pan, mute, envio e retorno de efeitos |
| **EQ-3** | Equalizador paramétrico de 3 bandas com passa-alta |
| **COMPRESSOR** | Compressor com joelho, mix paralelo e entrada de sidechain |
| **SIDECHAIN** | Abaixa o som a cada batida, para aquele efeito de "bombear" |
| **LIMITER** | Segura os picos no fim da cadeia |
| **SATURA** | Cinco sabores de distorção: fita, válvula, diodo, fuzz e dobra |
| **ESTÉREO** | Ajusta a largura da imagem e deixa os graves em mono |
| **XFADE** | Transição entre dois sinais |

### Efeitos

![Módulos de efeitos](docs/img/cat-efeitos.png)

| Módulo | O que faz |
|---|---|
| **ECHO** | Delay de fita com wow, ping-pong e sincronia com o clock |
| **CATEDRAL** | Reverb enorme, com shimmer, até 60 s de cauda e freeze |
| **NÉVOA** | Granular: desfaz o som em grãos, muda o tom, inverte e congela |
| **ENSEMBLE** | Chorus estéreo que engorda e espalha |
| **FASER** | Phaser estéreo de 4 a 12 estágios |
| **REPETE** | Prende um trecho e repete: stutter, reverso e queda de velocidade |
| **POEIRA** | Lo-fi: estalos de vinil, chiado, calor e bitcrush |

### Visual

Para enxergar o som.

![Módulos visuais](docs/img/cat-visual.png)

| Módulo | O que faz |
|---|---|
| **SCOPE** | Osciloscópio de dois canais, com modo XY |
| **VETOR** | Estereograma: mostra a largura e a correlação do estéreo |
| **ESPECTRO** | Analisador de frequências que compara dois sinais |
| **CASCATA** | Espectrograma rolante em quatro paletas |
| **FITA** | Forma de onda dos últimos segundos, em estéreo |
| **FASE** | Retrato de fase: o som desenhado contra ele mesmo, com atraso |
| **MANDALA** | Caleidoscópio desenhado pelo áudio |

### Saída

| Módulo | O que faz |
|---|---|
| **SAÍDA** | O volume final, com medidores e um "ferrofluido" que reage ao som |

## Demos

Dez patches prontos para ouvir, desmontar e aprender. Abra pelo botão **DEMO** ou com `Shift` + a letra.

| | Demo | Clima |
|---|---|---|
| **A** | PAISAGEM | Ambient: pulso euclidiano, drone, eco, névoa e catedral |
| **B** | BATIDA | Bateria, baixo FM e coro bombeando no sidechain |
| **C** | TIMBRE | Vogais e dobras girando devagar |
| **D** | ATRATORES | Caos tocando metal e sinos |
| **E** | OFICINA | Percussão montada peça por peça |
| **F** | AMPLO | Estéreo bem aberto, com espirais infinitas |
| **G** | BERLIM | Sequência hipnótica com dois VCOs no LADDER |
| **H** | POEIRA | Lo-fi com vinil, fita e stutter |
| **I** | CARRILHÃO | Sinos e cordas em métricas cruzadas |
| **J** | ESTÚDIO | Patch grande, com 25 módulos e todos os visualizadores |

| BATIDA | TIMBRE |
|---|---|
| ![Demo BATIDA](docs/img/demo-batida.png) | ![Demo TIMBRE](docs/img/demo-timbre.png) |

![Demo ESTÚDIO](docs/img/demo-estudio.png)

## Como usar

Precisa do [Node.js](https://nodejs.org).

```bash
git clone https://github.com/ribeiroLevi/eter.git
cd eter
npm install
npm start
```

No Windows, depois do `npm install`, basta dar dois cliques em `ETER.bat`.

| Ação | Como |
|---|---|
| Adicionar módulo | Clique direito no vazio |
| Ligar módulos | Arraste de uma porta até outra |
| Desconectar | Clique direito na porta |
| Modular um knob | Ligue um cabo na bolinha ao lado dele (a roda ajusta a profundidade) |
| Voltar um knob ao padrão | Duplo clique |
| Tocar / pausar | `Espaço` |
| Mover a vista / zoom | Arraste com o botão direito ou do meio / roda do mouse |
| Enquadrar / ver o rack inteiro | `F` / `0` |
| Duplicar / remover | `Ctrl+D` / `Del` |
| Opacidade dos cabos | `C` |
| Salvar / abrir patch | `Ctrl+S` / `Ctrl+O` |
