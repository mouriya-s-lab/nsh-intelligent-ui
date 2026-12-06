import { computed, effect, signal, Text, View } from 'nsh'
import { Button } from './actions'
import { color, type Look } from './appearance'

export type TimerProps = Look & {
  seconds: number
  onChange: (seconds: number) => void
  label?: string
  disabled?: boolean
}

type Countdown =
  | { mode: 'idle' }
  | { mode: 'running' | 'paused'; resetTo: number }

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const tail = String(seconds % 60).padStart(2, '0')
  if (minutes < 60) return `${minutes}:${tail}`
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${tail}`
}

export function Timer(props: TimerProps) {
  const session = signal<Countdown>({ mode: 'idle' })
  const remaining = computed(() => {
    const seconds = props.seconds
    return Number.isFinite(seconds) && seconds >= 0 ? Math.floor(seconds) : null
  })
  const available = computed(() => remaining() !== null)
  const display = computed(() => {
    const seconds = remaining()
    return seconds === null ? 'Unavailable' : clock(seconds)
  })

  effect(() => {
    const current = session()
    if (current.mode === 'idle') return
    if (!available()) {
      session.set({ mode: 'idle' })
      return
    }
    if (current.mode !== 'running') return
    const interval = setInterval(() => {
      const seconds = remaining()
      if (seconds === null) return
      if (seconds <= 1) session.set({ mode: 'paused', resetTo: current.resetTo })
      if (seconds > 0) props.onChange(seconds - 1)
    }, 1000)
    return () => clearInterval(interval)
  })

  function toggle() {
    const current = session()
    const seconds = remaining()
    if (seconds === null || seconds === 0) return
    if (current.mode === 'idle') session.set({ mode: 'running', resetTo: seconds })
    else session.set({ mode: current.mode === 'running' ? 'paused' : 'running', resetTo: current.resetTo })
  }

  function reset() {
    const current = session()
    if (current.mode === 'idle') return
    session.set({ mode: 'idle' })
    props.onChange(current.resetTo)
  }

  return (
    <View
      class={`min-w-0 flex-row flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 ${props.class ?? ''}`}
      style={props.style}
    >
      <View
        class="min-w-0 shrink gap-[2px]"
        accessible
        role="timer"
        accessibilityLabel={props.label || 'Timer'}
        accessibilityValue={{ text: display() }}
      >
        <If when={props.label}>
          <Text class="text-sm text-foreground" style={{ fontWeight: 560 }}>{props.label}</Text>
        </If>
        <Text
          class="text-foreground"
          style={{
            fontSize: 32,
            lineHeight: 35.2,
            fontWeight: 640,
            fontVariant: 'tabular-nums',
            letterSpacing: -0.32,
            color: remaining() === 0 && session().mode !== 'idle' ? color('success') : undefined,
          }}
        >
          {display()}
        </Text>
      </View>
      <View class="flex-row gap-2">
        <Button
          label={session().mode === 'running' ? 'Pause' : session().mode === 'paused' && (remaining() ?? 0) > 0 ? 'Resume' : 'Start'}
          icon={session().mode === 'running' ? 'pause' : 'play'}
          size="sm"
          disabled={props.disabled || !remaining()}
          action={toggle}
        />
        <Button
          label="Reset"
          icon="rotate-ccw"
          size="sm"
          variant="ghost"
          disabled={props.disabled || !available() || session().mode === 'idle'}
          action={reset}
        />
      </View>
    </View>
  )
}
