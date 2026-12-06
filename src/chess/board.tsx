import {
  AnimatedValue, Canvas, Text, View, colorScheme, computed, effect, reduceMotion, signal,
  type CanvasRenderingContext2D, type CanvasSize, type GestureResponderEvent, type ViewStyle,
} from 'nsh'
import { Button } from '../actions'
import { color, type Look } from '../appearance'
import { Chess } from './engine/chess'
import { bestMove, lineProgress, positionInfoFromReplay, replay, tryMove, type Move, type PieceSymbol, type Square } from './position'

export type ChessBoardProps = Look & {
  moves: readonly string[]
  onChange?: (moves: string[]) => void
  fen?: string
  mode?: 'view' | 'free' | 'computer' | 'line'
  side?: 'white' | 'black'
  line?: readonly string[]
  level?: 'easy' | 'medium' | 'hard'
  arrows?: readonly string[]
  highlights?: readonly string[]
}

type Arrow = Pick<Move, 'from' | 'to'>
type Stone = { color: 'w' | 'b'; type: PieceSymbol }
type Drag = { from: Square; finger: number; x: number; y: number }

const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const ranks = [8, 7, 6, 5, 4, 3, 2, 1] as const
const whiteOrder = ranks.flatMap(rank => files.map(file => `${file}${rank}` as const))
const blackOrder = [...whiteOrder].reverse()
const symbols: Record<PieceSymbol, string> = { p: '♟︎', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' }
const names: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const levels = { easy: { depth: 1, jitter: 150 }, medium: { depth: 2, jitter: 40 }, hard: { depth: 2, jitter: 0 } }
const cover: ViewStyle = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }
const drawing: ViewStyle = { ...cover, pointerEvents: 'none' }
const symbolFonts = '"Apple Symbols", "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", serif'

function words(input: unknown): string[] {
  const result: string[] = []
  function add(value: unknown) {
    if (typeof value === 'string') {
      const tokens = value.match(/[^\s,]+/g)
      if (tokens) for (const token of tokens) result.push(token)
      else result.push('')
    } else if (Array.isArray(value)) {
      for (const item of value) add(item)
    } else if (value && typeof value === 'object' && 'from' in value && 'to' in value && typeof value.from === 'string' && typeof value.to === 'string') {
      result.push(value.from + value.to)
    } else result.push('')
  }
  add(input)
  return result
}

function squareName(value: string): Square | undefined {
  const square = value.trim().toLowerCase()
  return /^[a-h][1-8]$/.test(square) ? square as Square : undefined
}

function arrowOf(text: string, fen: string): Arrow | undefined {
  if (!text) return undefined
  const pair = /^([a-h][1-8])[-x]?([a-h][1-8])$/i.exec(text)
  if (pair) return { from: pair[1].toLowerCase() as Square, to: pair[2].toLowerCase() as Square }
  return tryMove(new Chess(fen), text) ?? undefined
}

function indexOf(square: Square, flipped = false): number {
  const index = (8 - Number(square[1])) * 8 + square.charCodeAt(0) - 97
  return flipped ? 63 - index : index
}

function drawArrow(cx: CanvasRenderingContext2D, arrow: Arrow, flipped: boolean, cell: number) {
  const from = indexOf(arrow.from, flipped), to = indexOf(arrow.to, flipped)
  if (from === to) return
  const dx = (to % 8 - from % 8) * cell, dy = ((to >> 3) - (from >> 3)) * cell
  const tip = Math.hypot(dx, dy) - cell * 0.1, shoulder = tip - cell * 0.51, half = cell * 0.085
  cx.save()
  cx.translate((from % 8 + 0.5) * cell, ((from >> 3) + 0.5) * cell)
  cx.rotate(Math.atan2(dy, dx))
  cx.fillStyle = '#1e7846c7'
  cx.beginPath()
  cx.moveTo(0, -half)
  cx.lineTo(shoulder, -half)
  cx.lineTo(shoulder, -half * 3)
  cx.lineTo(tip, 0)
  cx.lineTo(shoulder, half * 3)
  cx.lineTo(shoulder, half)
  cx.lineTo(0, half)
  cx.arc(0, 0, half, Math.PI / 2, Math.PI * 1.5)
  cx.closePath()
  cx.fill()
  cx.restore()
}

function drawPiece(cx: CanvasRenderingContext2D, piece: Stone, x: number, y: number, size: number, dark: boolean) {
  const white = piece.color === 'w', glyph = symbols[piece.type]
  cx.fillStyle = white ? '#fffdf8' : '#2b2620'
  cx.strokeStyle = white ? '#2b2620' : dark ? '#d9d0c2' : '#ffffff40'
  cx.lineWidth = size * (white ? 0.04 : 0.02)
  cx.strokeText(glyph, x, y)
  cx.fillText(glyph, x, y)
}

export function ChessBoard(props: ChessBoardProps) {
  const mode = () => props.mode === 'line' || props.mode === 'free' || props.mode === 'computer' ? props.mode : 'view'
  const flipped = () => props.side === 'black'
  const side = () => flipped() ? 'b' : 'w'
  const order = () => flipped() ? blackOrder : whiteOrder
  const acceptsChanges = () => !!props.onChange && mode() !== 'view'
  const replayInput = (input: unknown) => replay(words(input), props.fen, acceptsChanges() ? 'play' : 'analysis')
  const position = computed(() => {
    const result = replayInput(props.moves)
    const { game } = result
    return { ...result, pieces: game.board().flat(), fen: game.fen(), turn: game.turn(), check: game.inCheck(), over: game.isGameOver() }
  })
  const pieceAt = (square: Square) => position().pieces[indexOf(square)]
  const target = computed(() => mode() === 'line' && props.line != null ? replayInput(props.line) : null)
  const progress = computed(() => {
    const line = target()
    return line && lineProgress(position(), line)
  })
  const warning = computed(() => {
    const issue = position().issue
    if (issue?.kind === 'fen') return 'Invalid starting FEN. Showing the game from the default starting position.'
    if (issue?.kind === 'move') return `Stopped at ${issue.move || '(empty move)'}: not a legal move here.`
    const lineIssue = target()?.issue
    return lineIssue?.kind === 'move' ? `Invalid line at ${lineIssue.move || '(empty move)'}: not a legal move here.` : null
  })
  const writable = () => acceptsChanges() && !position().issue && !target()?.issue
  const canMove = computed(() => writable() && !position().over && (mode() === 'free' || position().turn === side()) && !progress()?.done && progress()?.onLine !== false)
  const selected = signal<Square | null>(null)
  const drag = signal<Drag | null>(null)
  const lifted = computed(() => drag()?.from)
  const hint = signal(false)
  const wrong = signal<Square | null>(null, { equals: false })
  const shake = new AnimatedValue(0)
  const thinking = signal(false)
  const width = signal(0)
  const targets = computed(() => {
    const square = selected(), destinations = new Map<Square, Move>()
    if (square && canMove()) {
      for (const move of position().game.moves({ square, verbose: true })) {
        if (!move.promotion || move.promotion === 'q') destinations.set(move.to, move)
      }
    }
    return destinations
  })
  const marked = computed(() => new Set(props.highlights == null ? undefined : words(props.highlights).map(squareName).filter((s): s is Square => s !== undefined)))
  const arrows = computed(() => {
    const list = props.arrows == null ? [] : words(props.arrows), next = hint() ? progress()?.next : null
    if (next) list.push(next)
    const fen = position().fen
    return list.map(a => arrowOf(a, fen)).filter((a): a is Arrow => a !== undefined)
  })

  effect(() => {
    position(); flipped(); mode(); progress()
    selected.set(null)
    drag.set(null)
    hint.set(false)
    wrong.set(null)
  })
  effect(() => {
    if (!wrong()) return
    if (!reduceMotion()) void shake.keyframes([0, -3, 0, 3, 0], { duration: 300, iterations: 2 })
    const timer = setTimeout(() => wrong.set(null), 700)
    return () => { clearTimeout(timer); shake.set(0) }
  })

  const reply = computed(() => {
    const p = position(), m = mode()
    if (!writable() || p.over || p.turn === side()) return null
    if (m === 'computer') {
      const level = props.level === 'hard' || props.level === 'easy' ? levels[props.level] : levels.medium
      return { delay: 350, moves: p.san, choose: () => bestMove(p.san, p.startFen, level.depth, level.jitter) }
    }
    const next = m === 'line' ? progress()?.next : null
    return next ? { delay: 450, moves: p.san, choose: () => next } : null
  })
  effect(() => {
    const pending = reply()
    if (!pending) return
    thinking.set(true)
    const timer = setTimeout(() => {
      if (reply() !== pending) return
      const move = pending.choose()
      thinking.set(false)
      if (move) props.onChange?.([...pending.moves, move])
    }, pending.delay)
    return () => { clearTimeout(timer); thinking.set(false) }
  })

  function play(move: Move) {
    if (!canMove()) return
    selected.set(null)
    const expected = progress()?.next
    if (expected && move.san !== expected) wrong.set(move.to)
    else props.onChange?.([...position().san, move.san])
  }
  function pick(square: Square) {
    if (!canMove()) return false
    const move = targets().get(square)
    if (move) { play(move); return false }
    const own = pieceAt(square)?.color === position().turn
    selected.set(own ? square : null)
    return own
  }
  function pointer(square: Square, e: GestureResponderEvent): Drag {
    const i = indexOf(square, flipped()), cell = width() / 8
    return { from: square, finger: e.identifier, x: (i % 8) * cell + e.locationX, y: (i >> 3) * cell + e.locationY }
  }
  function release(e: GestureResponderEvent) {
    const d = drag()
    if (!d || d.finger !== e.identifier) return
    drag.set(null)
    const { x, y } = pointer(d.from, e), span = width()
    if (x < 0 || x >= span || y < 0 || y >= span) return
    const to = order()[Math.floor(8 * y / span) * 8 + Math.floor(8 * x / span)]
    const move = targets().get(to)
    if (move && move.from === d.from) play(move)
  }
  const undoIndex = computed(() => {
    if (!writable()) return -1
    const { played } = position()
    for (let i = played.length - 1; i >= 0; i--) {
      if (mode() === 'free' || played[i].color === side()) return i
    }
    return -1
  })
  function undo() {
    const index = undoIndex()
    if (index >= 0) props.onChange?.(position().san.slice(0, index))
  }
  const canReset = () => writable() && position().played.length > 0
  function reset() {
    if (canReset()) props.onChange?.([])
  }
  const status = computed(() => {
    const p = position(), line = progress()
    if (warning()) return 'Read-only'
    if (p.over) return positionInfoFromReplay(p).status
    if (line && !line.onLine) return 'Off the line'
    if (line?.done) return 'Line complete'
    if (thinking()) return mode() === 'computer' ? 'Thinking…' : 'Opponent to move…'
    if (wrong()) return 'Not that one, try again'
    if (mode() === 'free') return p.turn === 'w' ? 'White to move' : 'Black to move'
    return p.check ? 'Check! Your move' : 'Your move'
  })

  function drawBoard(cx: CanvasRenderingContext2D, size: CanvasSize) {
    const cell = size.width / 8
    if (cell <= 0) return
    const p = position(), squares = order(), dark = colorScheme() === 'dark'
    const lightSquare = dark ? '#cdbb9c' : '#efe3cc', darkSquare = dark ? '#8f6a48' : '#b58b62'
    const last = p.played.at(-1), chosen = selected(), incorrect = wrong(), marks = marked(), raised = lifted()
    const labelSize = Math.max(9, cell * 0.192)
    cx.font = `700 ${labelSize}px system-ui`
    for (let i = 0; i < squares.length; i++) {
      const sq = squares[i], col = i % 8, row = i >> 3, x = col * cell, y = row * cell
      const isDark = (col + row) % 2 !== 0, piece = pieceAt(sq)
      cx.fillStyle = isDark ? darkSquare : lightSquare
      cx.fillRect(x, y, cell, cell)
      if (incorrect === sq) {
        cx.save()
        cx.translate(shake, 0)
        cx.fillStyle = '#e63c328c'
        cx.fillRect(x, y, cell, cell)
        cx.restore()
      } else if (p.check && piece?.type === 'k' && piece.color === p.turn) {
        const glow = cx.createRadialGradient(x + cell / 2, y + cell / 2, 0, x + cell / 2, y + cell / 2, cell * 0.54)
        glow.addColorStop(0, '#e63c32d9'); glow.addColorStop(0.74, '#e63c3259'); glow.addColorStop(1, '#e63c3200')
        cx.fillStyle = glow
        cx.fillRect(x, y, cell, cell)
      } else {
        const tint = chosen === sq ? '#78b45a99' : marks.has(sq) ? '#508ce673' : last?.from === sq || last?.to === sq ? '#f6d64a8c' : null
        if (tint) { cx.fillStyle = tint; cx.fillRect(x, y, cell, cell) }
      }
      if (col === 0 || row === 7) {
        cx.fillStyle = isDark ? lightSquare : darkSquare
        if (col === 0) { cx.textAlign = 'left'; cx.textBaseline = 'top'; cx.fillText(sq[1], x + 3, y + 2) }
        if (row === 7) { cx.textAlign = 'right'; cx.textBaseline = 'bottom'; cx.fillText(sq[0], x + cell - 3, y + cell - 2) }
      }
    }
    const pieceSize = cell * 0.832
    cx.font = `${pieceSize}px ${symbolFonts}`
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'
    for (let i = 0; i < squares.length; i++) {
      const sq = squares[i], stone = pieceAt(sq)
      if (!stone) continue
      if (sq === raised) cx.globalAlpha = 0.3
      drawPiece(cx, stone, (i % 8 + 0.5) * cell, ((i >> 3) + 0.48) * cell, pieceSize, dark)
      if (sq === raised) cx.globalAlpha = 1
    }
    for (const [sq, move] of targets()) {
      const i = indexOf(sq, flipped())
      cx.beginPath()
      cx.arc((i % 8 + 0.5) * cell, ((i >> 3) + 0.5) * cell, cell * (move.captured ? 0.415 : 0.15), 0, 2 * Math.PI)
      if (move.captured) { cx.strokeStyle = '#1428144d'; cx.lineWidth = cell * 0.048; cx.stroke() }
      else { cx.fillStyle = '#14281447'; cx.fill() }
    }
    for (const a of arrows()) drawArrow(cx, a, flipped(), cell)
  }
  function drawDrag(cx: CanvasRenderingContext2D, size: CanvasSize) {
    const d = drag(), stone = d && pieceAt(d.from)
    if (!d || !stone) return
    const cell = size.width / 8, fontSize = cell * 0.932
    cx.font = `${fontSize}px ${symbolFonts}`
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineJoin = 'round'
    drawPiece(cx, stone, d.x, d.y - cell * 0.05, fontSize, colorScheme() === 'dark')
  }
  function label(square: Square) {
    const piece = pieceAt(square), target = targets().get(square)
    return `${square}, ${piece ? `${piece.color === 'w' ? 'white' : 'black'} ${names[piece.type]}` : 'empty'}${target ? target.captured ? ', legal capture' : ', legal move' : ''}`
  }
  const annotations = computed(() => [
    ...Array.from(marked(), sq => `Highlighted ${sq}`), ...arrows().map(a => `Arrow from ${a.from} to ${a.to}`),
  ].join('. '))

  return (
    <View class={`w-full max-w-[440px] self-center gap-2 ${props.class ?? ''}`} style={props.style}>
      <View class="relative w-full rounded-[10px] overflow-hidden" style={{ aspectRatio: 1, userSelect: 'none', boxShadow: '0 4px 14px #00000024' }}
        onLayout={e => width.set(e.bounds.size.width)} accessible={mode() === 'view'} role={mode() === 'view' ? 'image' : 'group'}
        accessibilityLabel={`Chess position: ${position().fen}`} accessibilityDescription={annotations() || undefined}>
        <Canvas style={drawing} accessible={false} accessibilityElementsHidden draw={drawBoard} />
        <If when={mode() !== 'view'}>
          <View style={{ ...cover, display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gridTemplateRows: 'repeat(8, 1fr)', direction: 'ltr' }}>
            <Each of={order()}>{square => (
              <View class="focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]"
                style={{ pointerEvents: 'box-only' }} accessible role="button" accessibilityLabel={label(square())}
                accessibilityState={{ selected: selected() === square(), disabled: !canMove() }}
                focusable={canMove() && (pieceAt(square())?.color === position().turn || targets().has(square()))}
                onPress={() => { pick(square()) }}
                onStartShouldSetResponder={() => canMove() && pieceAt(square())?.color === position().turn}
                onResponderGrant={e => { if (pick(square())) drag.set(pointer(square(), e)); return true }}
                onResponderMove={e => { const d = drag(); if (d && d.finger === e.identifier) drag.set(pointer(d.from, e)) }}
                onResponderEnd={release} onResponderTerminate={() => drag.set(null)} />
            )}</Each>
          </View>
        </If>
        <If when={lifted()}><Canvas style={drawing} accessible={false} accessibilityElementsHidden draw={drawDrag} /></If>
      </View>
      <If when={mode() !== 'view'}>
        <View class="min-h-8 flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <View class="flex-row items-center gap-2">
            <If when={thinking()}><View class={`${reduceMotion() ? '' : 'animate-spin'} h-3 w-3 rounded-full border-2 border-border border-t-foreground`} accessibilityElementsHidden /></If>
            <Text accessibilityLiveRegion="polite" accessibilityLabel={hint() && progress()?.next ? `${status()}. Hint: ${progress()?.next}` : status()}
              class="text-sm font-semibold text-foreground" style={{ color: wrong() ? color('danger') : !warning() && (progress()?.done || position().game.isCheckmate()) ? color('success') : undefined }}>{status()}</Text>
          </View>
          <View class="flex-row flex-wrap gap-1">
            <If when={mode() === 'line' && progress()?.next && position().turn === side()}>
              <Button label="Hint" icon="lightbulb" size="sm" variant="outline" action={() => hint.update(shown => !shown)} />
            </If>
            <Button label="Undo" icon="undo-2" size="sm" variant="outline" disabled={undoIndex() < 0} action={undo} />
            <Button label="Reset" icon="rotate-ccw" size="sm" variant="outline" disabled={!canReset()} action={reset} />
          </View>
        </View>
      </If>
      <If when={warning()}>{message => <Text class="text-xs" style={{ color: color('danger') }} role="alert">{message()}</Text>}</If>
    </View>
  )
}
