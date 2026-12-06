import {
  Canvas, Overlay, Text as NativeText, View, createAnimatedValue, effect, lifecycle,
  platform, reduceMotion, signal, token, type CanvasRenderingContext2D, type CanvasSize, type JSX,
} from 'nsh'
import { Toggle } from 'nsh/base'
import { radius, type Look } from './appearance'
import { Text } from './typography'

export type FlashcardProps = Look & {
  front: JSX.Element
  back: JSX.Element
  hint?: string
}

export type CelebrationProps = Look & {
  when: boolean
  paused?: boolean
  interacted?: boolean
}

function wordOrSlot(value: JSX.Element, back: boolean): JSX.Element {
  if (typeof value !== 'string') return value
  return <Text text={value} style={{
    textAlign: 'center', fontSize: back ? 16 : 21, fontWeight: back ? 560 : 640,
    lineHeight: back ? 21 : 27, letterSpacing: back ? 0 : -0.4,
  }} />
}

function CardFace(props: { back: boolean; flipped: boolean; content: JSX.Element; hint?: string }) {
  const visible = () => props.flipped === props.back
  const still = () => platform.idiom === 'terminal' || reduceMotion() || lifecycle() !== 'active'
  return (
    <View
      accessibilityElementsHidden={!visible()}
      importantForAccessibility={visible() ? 'auto' : 'no-hide-descendants'}
      class={`relative flex-col items-center justify-center gap-2 border border-border group-hover:border-muted-foreground ${props.back ? 'bg-muted' : 'bg-background'}`}
      style={{
        gridColumn: 1, gridRow: 1, minWidth: 0, minHeight: 168, paddingHorizontal: 18,
        paddingTop: 20, paddingBottom: 30, borderRadius: radius('xl'),
        pointerEvents: visible() ? 'auto' : 'none', backfaceVisibility: 'hidden',
        visibility: still() && !visible() ? 'hidden' : 'visible',
        transform: `perspective(900px) rotateY(${(props.flipped ? 180 : 0) - (props.back ? 180 : 0)}deg)`,
        transitionProperty: 'transform', transitionDuration: still() ? 0 : 450,
        transitionTimingFunction: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
      }}
    >
      {wordOrSlot(props.content, props.back)}
      <If when={!props.back}>
        <NativeText class="absolute text-muted-foreground" style={{ bottom: 10, fontSize: 11, textAlign: 'center' }}>
          {props.hint || 'Tap to flip'}
        </NativeText>
      </If>
    </View>
  )
}

export function Flashcard(props: FlashcardProps) {
  const flipped = signal(false)
  return (
    <Toggle
      pressed={flipped()}
      onChange={({ pressed }) => flipped.set(pressed)}
      class={`group grid w-full cursor-pointer rounded-xl focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[3px] ${props.class ?? ''}`}
      style={props.style}
    >
      <CardFace back={false} flipped={flipped()} content={props.front} hint={props.hint} />
      <CardFace back={true} flipped={flipped()} content={props.back} />
    </Toggle>
  )
}

const burstMs = 2200

function Confetti(props: Look & { run: number; finish: (run: number) => void }) {
  const elapsed = createAnimatedValue(0)
  effect(() => {
    const run = props.run
    elapsed.set(0)
    void elapsed.timing(burstMs, { duration: burstMs, easing: 'linear' }).then(({ finished }) => {
      if (finished) props.finish(run)
    })
    return () => elapsed.set(0)
  })

  function draw(cx: CanvasRenderingContext2D, { width, height }: CanvasSize) {
    const colors = [token('chart-1'), token('chart-2'), token('chart-3'), token('chart-4'), token('chart-5'), '#4b9ca6']
    for (let i = 0; i < 70; i++) {
      const start = i % 10 * 40
      const progress = elapsed.interpolate({
        inputRange: [start, start + 1200 + i * 53 % 900], outputRange: [0, 1], easing: [0.2, 0.6, 0.4, 1],
      })
      cx.save()
      cx.fillStyle = colors[i % colors.length]
      cx.globalAlpha = progress.mul(-0.3).add(1)
      cx.translate(width * (i * 37 % 100) / 100 + 4, -6)
      cx.translate(progress.mul(i * 71 % 200 - 100), progress.mul(height * 1.05))
      cx.rotate(progress.mul((i * 97 % 720) * Math.PI / 180))
      cx.beginPath()
      cx.roundRect(-4, -6, 8, 12, 2)
      cx.fill()
      cx.restore()
    }
  }

  return (
    <Overlay
      accessible={false} accessibilityElementsHidden={true} importantForAccessibility="no-hide-descendants"
      class={`inset-0 overflow-hidden ${props.class ?? ''}`}
      style={[{ top: 0, right: 0, bottom: 0, left: 0, zIndex: 3000 }, props.style, { pointerEvents: 'none' }]}
    >
      <Canvas draw={draw} style={{ width: '100%', height: '100%', pointerEvents: 'none' }} />
    </Overlay>
  )
}

export function Celebration(props: CelebrationProps) {
  const burst = signal(0)
  let sequence = 0
  let previous: boolean | undefined
  effect(() => {
    const enabled = !reduceMotion() && lifecycle() === 'active'
    if (!enabled) burst.set(0)
    if (props.paused) return
    const current = props.when === true
    if (current && previous === false && enabled && props.interacted !== false) burst.set(++sequence)
    previous = current
  })

  function finish(run: number) {
    if (burst() === run) burst.set(0)
  }

  return (
    <If when={burst()}>
      {(run) => <Confetti run={run()} finish={finish} class={props.class} style={props.style} />}
    </If>
  )
}
