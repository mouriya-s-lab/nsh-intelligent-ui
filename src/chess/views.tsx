import { colorScheme, computed, platform, reduceMotion, Text, token, View } from 'nsh'
import { Progress } from 'nsh/base'
import { color, type Look } from '../appearance'
import { Glyph } from '../icons'
import { openingChecks, parsePiece, positionInfoFromReplay, replay, type Move, type PieceSymbol, type Square } from './position'

export type ChessPieceProps = Look & { piece: string; size?: 'sm' | 'md' | 'lg' }
export type EvalBarProps = Look & { value: number; label?: string }
export type MoveListProps = Look & { moves: readonly string[]; fen?: string }
export type PositionSummaryProps = MoveListProps & { side?: 'white' | 'black' }

type PieceColor = 'w' | 'b'

const pieces: Record<PieceSymbol, { name: string; filled: string; outline: string }> = {
  k: { name: 'king', filled: '♚', outline: '♔' },
  q: { name: 'queen', filled: '♛', outline: '♕' },
  r: { name: 'rook', filled: '♜', outline: '♖' },
  b: { name: 'bishop', filled: '♝', outline: '♗' },
  n: { name: 'knight', filled: '♞', outline: '♘' },
  p: { name: 'pawn', filled: '♟︎', outline: '♙' },
}
const white = '#fffdf8'
const black = '#2b2620'
const pieceSize = { sm: 18, md: 28, lg: 44 }

function PieceGlyph(props: Look & { type: PieceSymbol; color: PieceColor; size: number }) {
  const terminal = platform.idiom === 'terminal'
  return (
    <Text
      accessible role="image" accessibilityLabel={`${props.color === 'w' ? 'White' : 'Black'} ${pieces[props.type].name}`}
      class={props.class}
      style={[{
        alignSelf: 'flex-start', verticalAlign: 'middle', textAlign: 'center', userSelect: 'none',
        fontFamily: '"Apple Symbols", "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", serif',
        fontSize: props.size, color: terminal ? token('foreground') : props.color === 'w' ? white : black,
        textShadow: terminal ? undefined : `0 0 ${Math.max(1.4, props.size * 0.075)}px ${props.color === 'w' ? black : colorScheme() === 'dark' ? '#d9d0c2' : '#ffffff80'}`,
      }, props.style]}
    >
      {terminal && props.color === 'w' ? pieces[props.type].outline : pieces[props.type].filled}
    </Text>
  )
}

export function ChessPiece(props: ChessPieceProps) {
  const piece = computed(() => parsePiece(props.piece))
  return (
    <If when={piece()}>
      {(p) => <PieceGlyph type={p().type} color={p().color} size={pieceSize[props.size ?? 'md']} class={props.class} style={props.style} />}
    </If>
  )
}

export function EvalBar(props: EvalBarProps) {
  const evaluation = computed(() => {
    const value = Number.isFinite(props.value) ? props.value : 0
    const mate = Math.abs(value) >= 99
    return {
      value: Math.max(-99, Math.min(99, value)),
      share: mate ? (value > 0 ? 100 : 0) : 50 + 50 * Math.tanh(value / 4),
      text: mate ? (value > 0 ? 'White mates' : 'Black mates') : `${value > 0 ? '+' : ''}${value.toFixed(1)}`,
      mate,
    }
  })
  const label = computed(() => typeof props.label === 'string' && props.label ? props.label : 'Evaluation')
  return (
    <View class={`min-w-0 flex-col gap-2 ${props.class ?? ''}`} style={props.style}
      accessible role="progressbar" accessibilityLabel={label()}
      accessibilityValue={{ min: -99, max: 99, now: evaluation().value, text: evaluation().mate ? evaluation().text : `${evaluation().text} pawns from White's side` }}>
      <View accessibilityElementsHidden class="flex-row items-baseline justify-between gap-2">
        <Text class="min-w-0 shrink text-sm text-foreground" style={{ fontWeight: 640 }}>{label()}</Text>
        <Text class="text-xl text-foreground" style={{ fontWeight: 760, fontVariant: 'tabular-nums' }}>{evaluation().text}</Text>
      </View>
      <Progress value={evaluation().share} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        trackClass="h-[14px] overflow-hidden rounded-full border border-border" trackStyle={{ backgroundColor: black }}
        indicatorClass="h-full" indicatorStyle={{ backgroundColor: white, transitionProperty: 'width', transitionDuration: reduceMotion() ? 0 : 300, transitionTimingFunction: 'ease' }} />
    </View>
  )
}

function collectMoves(value: unknown, moves: string[]) {
  if (typeof value === 'string') {
    for (const token of value.split(/[\s,]+/)) if (token) moves.push(token)
  } else if (Array.isArray(value)) {
    for (const item of value) collectMoves(item, moves)
  } else if (value && typeof value === 'object' && 'from' in value && 'to' in value && typeof value.from === 'string' && typeof value.to === 'string') {
    moves.push(value.from + value.to)
  }
}

function replayMoves(moves: readonly string[], fen?: string) {
  if (Array.isArray(moves) && moves.every((move) => typeof move === 'string' && /^[^\s,]+$/.test(move))) return replay(moves, fen)
  const tokens: string[] = []
  collectMoves(moves, tokens)
  return replay(tokens, fen)
}

type ScoreRow = { number: number; white: Move | null; black: Move | null }

function scoreRows(played: readonly Move[], firstNumber: number) {
  const rows: ScoreRow[] = []
  let number = firstNumber
  let whiteMove: Move | null = null
  for (const move of played) {
    if (move.color === 'w') {
      whiteMove = move
    } else {
      rows.push({ number: number++, white: whiteMove, black: move })
      whiteMove = null
    }
  }
  if (whiteMove) rows.push({ number, white: whiteMove, black: null })
  return rows
}

function spokenSquare(square: Square) {
  return `${square[0].toUpperCase()} ${square[1]}`
}

function MoveCell(props: { move: Move | null; latest: boolean }) {
  const description = () => {
    const move = props.move
    return move ? `${move.color === 'w' ? 'White' : 'Black'} ${move.san}, ${spokenSquare(move.from)} to ${spokenSquare(move.to)}${props.latest ? ', latest move' : ''}` : 'White did not move'
  }
  return (
    <Text accessibilityLabel={description()} class="rounded-md px-[6px] py-px text-sm text-foreground"
      style={{ fontWeight: 560, fontVariant: 'tabular-nums', backgroundColor: props.latest ? '#f6d64a8c' : undefined }}>
      {props.move?.san ?? '…'}
    </Text>
  )
}

export function MoveList(props: MoveListProps) {
  const sheet = computed(() => {
    const state = replayMoves(props.moves, props.fen)
    const rows = scoreRows(state.played, Number(state.startFen.split(' ')[5]))
    return { rows, result: rows.length && state.game.isGameOver() ? positionInfoFromReplay(state).result : null }
  })
  return (
    <View class={props.class} style={props.style} role="list" accessibilityLabel="Moves">
      <If when={sheet().rows.length} else={<Text class="text-[13px] text-muted-foreground">No moves yet</Text>}>
        <View style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', columnGap: 12, rowGap: 2 }}>
          <Each of={sheet().rows} key={(row) => row.number}>
            {(row, index) => (
              <View style={{ display: 'grid', gridTemplateColumns: '28px minmax(max-content, 1fr) minmax(max-content, 1fr)', alignItems: 'center', gap: 4, paddingVertical: 2 }}>
                <Text class="text-xs text-muted-foreground" accessibilityLabel={`Move ${row().number}`}>{row().number}.</Text>
                <MoveCell move={row().white} latest={index() === sheet().rows.length - 1 && row().black === null} />
                <If when={row().black}>
                  {(move) => <MoveCell move={move()} latest={index() === sheet().rows.length - 1} />}
                </If>
              </View>
            )}
          </Each>
        </View>
        <If when={sheet().result}>
          {(result) => <Text class="pt-1 text-sm font-bold text-foreground" accessibilityLabel={`Game result ${result()}`}>{result()}</Text>}
        </If>
      </If>
    </View>
  )
}

function Captures(props: { label: string; pieces: readonly string[]; color: PieceColor }) {
  return (
    <View class="min-h-[22px] flex-row items-center gap-2" accessible role="text"
      accessibilityLabel={`${props.label}: ${props.pieces.length ? props.pieces.join(', ') : 'nothing'}`}>
      <Text class="w-20 shrink-0 text-[13px] text-muted-foreground">{props.label}</Text>
      <View class="min-w-0 flex-1 flex-row flex-wrap items-center gap-px" accessibilityElementsHidden>
        <If when={props.pieces.length} else={<Text class="text-[13px] text-muted-foreground">nothing</Text>}>
          <Each of={props.pieces} key="index">
            {(name) => <If when={parsePiece(name())}>{(piece) => <PieceGlyph type={piece().type} color={props.color} size={20} />}</If>}
          </Each>
        </If>
      </View>
    </View>
  )
}

export function PositionSummary(props: PositionSummaryProps) {
  const state = computed(() => replayMoves(props.moves, props.fen))
  const info = computed(() => positionInfoFromReplay(state()))
  const checks = computed(() => {
    const { game, played } = state()
    const opening = openingChecks(game, played, props.side === 'black' ? 'b' : 'w')
    return [
      { label: 'Development', ok: opening.developed >= 3 || opening.moves < 4, detail: `${opening.developed} of 4 minor pieces out` },
      { label: 'King safety', ok: opening.castled || (opening.moves < 8 && opening.canCastle), detail: opening.castled ? 'Castled' : !opening.canCastle ? 'Lost castling rights' : opening.moves < 8 ? 'Can still castle' : 'Not castled yet' },
      { label: 'Center', ok: opening.centerPawns.length > 0 || opening.moves < 2, detail: opening.centerPawns.length ? `Pawns on ${opening.centerPawns.join(', ')}` : 'No center pawns' },
      { label: 'Queen', ok: opening.earlyQueenMoves < 2, detail: opening.earlyQueenMoves < 2 ? 'Not overused' : `Moved ${opening.earlyQueenMoves} times early` },
    ]
  })
  const difference = () => info().material.diff
  return (
    <View class={`min-w-0 flex-col gap-3 ${props.class ?? ''}`} style={props.style}>
      <View class="flex-row items-center justify-between gap-4">
        <View class="min-w-0 shrink flex-row items-center gap-2">
          <View accessibilityElementsHidden class="size-[14px] shrink-0 rounded-full border border-border" style={{ backgroundColor: info().turn === 'white' ? white : black }} />
          <Text class="min-w-0 shrink text-[15px] text-foreground" style={{ fontWeight: 640, color: info().checkmate ? color('success') : info().inCheck ? color('danger') : undefined }}>{info().status}</Text>
        </View>
        <View class="shrink-0 items-end border-l border-border pl-4">
          <Text class="text-foreground" style={{ fontSize: 26, lineHeight: 28, fontWeight: 760, fontVariant: 'tabular-nums' }}>{difference() === 0 ? '=' : `+${Math.abs(difference())}`}</Text>
          <Text class="text-xs text-muted-foreground">{difference() === 0 ? 'material even' : difference() > 0 ? 'White ahead' : 'Black ahead'}</Text>
        </View>
      </View>
      <View class="gap-1">
        <Captures label="White took" pieces={info().material.capturedByWhite} color="b" />
        <Captures label="Black took" pieces={info().material.capturedByBlack} color="w" />
      </View>
      <View role="list" accessibilityLabel={`Opening checks for ${props.side === 'black' ? 'Black' : 'White'}`}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 6 }}>
        <Each of={checks()} key={(check) => check.label}>
          {(check) => (
            <View accessible role="text" accessibilityLabel={`${check().label}, ${check().ok ? 'on track' : 'attention'}: ${check().detail}`}
              class={`min-w-0 flex-row items-center gap-2 rounded-[10px] px-[10px] py-2 ${check().ok ? 'bg-muted' : 'bg-destructive/10'}`}>
              <Glyph name={check().ok ? 'check-circle-2' : 'alert-triangle'} size={16} color={check().ok ? 'success' : 'danger'} />
              <Text class="text-[13px] text-foreground" style={{ fontWeight: 640 }}>{check().label}</Text>
              <Text class="min-w-0 flex-1 text-right text-[13px] text-muted-foreground" style={{ numberOfLines: 1 }}>{check().detail}</Text>
            </View>
          )}
        </Each>
      </View>
    </View>
  )
}
