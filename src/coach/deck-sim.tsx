import { computed, effect, signal, Text, View } from 'nsh'
import { Button as NativeButton, Progress } from 'nsh/base'
import { Button, IconButton } from '../actions'
import { color, type Look } from '../appearance'
import { Glyph } from '../icons'
import { findCard } from './cards'
import { GameCard } from './cards-view'
import { ARCHETYPES, simulateMatchup, type MatchupResult, type SimEvent } from './sim'

export type DeckSimProps = Look & {
  cards: string[]
  opponent?: string
}

type DeckRun = {
  key: string
  salt: number
  results: MatchupResult[]
  previous?: MatchupResult[]
}

const caption = 'text-xs font-semibold text-muted-foreground'
const focus = 'cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring'

function average(results: MatchupResult[]) {
  return results.length ? Math.round(results.reduce((sum, row) => sum + row.winRate, 0) / results.length) : 0
}

function signed(points: number) {
  return points > 0 ? `+${points}` : String(points)
}

function clock(t: number) {
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

function eventTone(event: SimEvent) {
  return event.success ? 'success' : event.kind === 'attack' ? 'warning' : 'danger'
}

function momentLabel(event: SimEvent, index: number) {
  const action = event.kind === 'attack' ? 'attack' : 'defense'
  return `Moment ${index + 1}, ${clock(event.t)}, ${action} ${event.success ? 'succeeded' : 'failed'}`
}

function CardTile(props: { name: string; played?: boolean }) {
  const label = computed(() => {
    const card = findCard(props.name)
    const status = props.played === undefined ? '' : props.played ? ', played' : ', not played'
    return `${card ? `${card.name}, ${card.elixir} elixir, ${card.rarity}` : props.name}${status}`
  })
  return (
    <View accessible accessibilityLabel={label()} tooltip={label()} class="w-16 items-center gap-1">
      <View class={`rounded-lg ${props.played === true ? 'outline-solid outline-2 outline-ring' : props.played === false ? 'opacity-50' : ''}`}>
        <GameCard name={props.name} size="xs" style={{ width: 40 }} />
      </View>
      <Text class="text-center text-xs text-muted-foreground">{props.name}</Text>
    </View>
  )
}

function CardStrip(props: { names: string[]; played?: string[] }) {
  return (
    <View class="min-w-0 flex-row flex-wrap items-center gap-2">
      <Each of={props.names} key="index">
        {(name) => <CardTile name={name()} played={props.played?.includes(name())} />}
      </Each>
    </View>
  )
}

function MatchupRow(props: { result: MatchupResult; before?: number; selected: boolean; pick: (name: string) => void }) {
  const change = computed(() => props.before === undefined ? 0 : props.result.winRate - props.before)
  const description = computed(() => `${props.result.archetype}, ${props.result.winRate}% win rate${props.before === undefined ? '' : `, previously ${props.before}%, ${signed(change())} percentage points since last swap`}`)
  return (
    <NativeButton onPress={() => props.pick(props.result.archetype)} selected={props.selected}
      accessibilityLabel={description()} accessibilityHint="Show matchup and sample battle" tooltip={description()}
      class={`${focus} min-w-0 flex-row items-center gap-3 rounded-lg px-2 py-2 selected:bg-accent hover:bg-muted`}>
      <View class="min-w-0 flex-1 gap-1">
        <Text class="text-sm font-medium text-foreground">{props.result.archetype}</Text>
        <View class="relative justify-center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Progress value={props.result.winRate} trackClass="h-2 overflow-hidden rounded-full bg-muted-foreground/20"
            indicatorClass="h-2 rounded-full" indicatorStyle={{
              backgroundColor: color(props.result.winRate >= 55 ? 'success' : props.result.winRate < 40 ? 'danger' : 'warning'),
            }} />
          <If when={props.before !== undefined}>
            <View class="absolute w-[2px] rounded-full bg-foreground/60" style={{ top: -2, bottom: -2, left: `${props.before ?? 0}%`, marginLeft: -1 }} />
          </If>
        </View>
      </View>
      <View class="min-w-[44px] items-end">
        <Text class="text-sm font-semibold text-foreground" style={{ fontVariant: 'tabular-nums' }}>{`${props.result.winRate}%`}</Text>
        <If when={change() !== 0}>
          <Text class="text-xs font-semibold" style={{ color: color(change() > 0 ? 'success' : 'danger'), fontVariant: 'tabular-nums' }}>{signed(change())}</Text>
        </If>
      </View>
    </NativeButton>
  )
}

function Replay(props: { opponent: string; events: SimEvent[] }) {
  const step = signal(0)
  const tally = computed(() => {
    const end = step()
    const events = props.events
    let dealt = 0
    let taken = 0
    for (let index = 0; index <= end && index < events.length; index++) {
      const moment = events[index]
      if (moment.kind === 'attack') dealt += moment.damage
      else taken += moment.damage
    }
    return `${dealt}% dealt · ${taken}% taken`
  })
  return (
    <If when={props.events[step()]}>
      {(current) => (
        <View class="min-w-0 gap-3 rounded-xl border border-border p-3">
          <View class="min-w-0 flex-row flex-wrap items-center justify-between gap-2">
            <Text role="header" class={caption}>{`Sample battle vs ${props.opponent}`}</Text>
            <Text class="text-xs font-medium text-foreground" style={{ fontVariant: 'tabular-nums' }}>{tally()}</Text>
          </View>
          <View class="min-w-0 gap-2 rounded-lg border-l-[3px] bg-muted p-3" style={{ borderLeftColor: color(eventTone(current())) }}>
            <View class="min-w-0 flex-row flex-wrap items-center gap-2">
              <Text class="text-sm font-semibold text-foreground" style={{ fontVariant: 'tabular-nums' }}>{clock(current().t)}</Text>
              <Text class={caption}>{current().kind === 'attack' ? 'You attack' : 'They push'}</Text>
              <CardStrip names={current().cards} />
            </View>
            <Text class={caption}>{`Your hand · ${current().elixir} elixir`}</Text>
            <CardStrip names={current().hand} played={current().played} />
            <View class="min-w-0 flex-row items-center gap-2">
              <Glyph name={current().success ? (current().kind === 'attack' ? 'swords' : 'shield-check') : 'shield-alert'} size={15} color={eventTone(current())} />
              <Text class="min-w-0 flex-1 text-sm text-foreground">{`${current().note}${current().damage ? ` ${current().kind === 'attack' ? '+' : '−'}${current().damage}%` : ''}`}</Text>
            </View>
          </View>
          <View role="group" accessibilityLabel="Sample battle timeline" class="min-w-0 gap-1">
            <View class="min-w-0 flex-row flex-wrap items-center justify-between gap-2">
              <IconButton label="Previous moment" icon="chevron-left" disabled={step() === 0} action={() => step.update(n => Math.max(0, n - 1))} />
              <Text class={caption}>{`Moment ${step() + 1} of ${props.events.length}`}</Text>
              <IconButton label="Next moment" icon="chevron-right" disabled={step() >= props.events.length - 1} action={() => step.update(n => Math.min(props.events.length - 1, n + 1))} />
            </View>
            <View class="min-w-0 flex-row flex-wrap items-center">
              <Each of={props.events} key="index">
                {(event, index) => (
                  <NativeButton class={`${focus} h-6 w-6 items-center justify-center rounded-md hover:bg-accent selected:bg-accent`}
                    selected={step() === index()} accessibilityLabel={momentLabel(event(), index())} tooltip={momentLabel(event(), index())}
                    onPress={() => step.set(index())}>
                    <View class={step() === index() ? 'outline-solid outline-2 outline-foreground outline-offset-1' : ''} style={{
                      width: 9, height: 9, borderRadius: event().kind === 'attack' ? 1 : 5,
                      transform: event().kind === 'attack' ? [{ rotate: '45deg' }] : undefined,
                      backgroundColor: color(eventTone(event())),
                    }} />
                  </NativeButton>
                )}
              </Each>
            </View>
          </View>
        </View>
      )}
    </If>
  )
}

function MatchupDetail(props: { result: MatchupResult }) {
  return (
    <View class="min-w-0 gap-3">
      <View class="min-w-0 flex-row flex-wrap gap-2">
        <If when={props.result.worstPush}>
          {(push) => (
            <View class="min-w-0 grow basis-[220px] gap-2 rounded-xl bg-destructive/10 p-3">
              <Text class={caption}>Beats you most</Text>
              <CardStrip names={push().cards} />
              <Text class="text-sm text-foreground">{`Gets through ${push().failRate}% of the time. ${push().reason}.`}</Text>
            </View>
          )}
        </If>
        <If when={props.result.bestDefender}>
          {(defender) => (
            <View class="min-w-0 grow basis-[220px] gap-2 rounded-xl bg-muted p-3">
              <Text class={caption}>Best defender</Text>
              <CardTile name={defender()} />
              <Text class="text-sm text-foreground">{`${defender()} stops the most pushes.`}</Text>
            </View>
          )}
        </If>
      </View>
      <Each of={[props.result.sample]}>
        {(sample) => <Replay opponent={props.result.archetype} events={sample().events} />}
      </Each>
    </View>
  )
}

export function DeckSim(props: DeckSimProps) {
  const salt = signal(0)
  const picked = signal<string | null>(null)
  const request = computed<{ cards: string[]; key: string; salt: number }>(last => {
    const cards = props.cards
    const key = cards.join('|')
    const seed = salt()
    return last && last.key === key && last.salt === seed ? last : { cards: cards.slice(), key, salt: seed }
  })
  const completed = signal<DeckRun>()
  effect(() => {
    const { cards, key, salt: seed } = request()
    if (!cards.length) {
      completed.set(undefined)
      return
    }
    const results: MatchupResult[] = []
    let handle = setTimeout(step, 0)
    function step() {
      const opponent = ARCHETYPES[results.length]
      results.push(simulateMatchup(cards, opponent, key, seed))
      if (results.length < ARCHETYPES.length) handle = setTimeout(step, 0)
      else completed.update(last => ({ key, salt: seed, results, previous: last?.key === key ? last.previous : last?.results }))
    }
    return () => clearTimeout(handle)
  })
  const run = computed(() => {
    const last = completed()
    const current = request()
    return last?.key === current.key && last.salt === current.salt ? last : undefined
  })
  const selected = computed(() => {
    const rows = run()?.results
    if (!rows) return
    const preference = (picked() ?? props.opponent)?.toLowerCase()
    return rows.find(row => row.archetype.toLowerCase() === preference)
      ?? rows.reduce<MatchupResult | undefined>((weakest, row) => !weakest || row.winRate < weakest.winRate ? row : weakest, undefined)
  })
  const overall = computed(() => {
    const value = run()
    return value ? average(value.results) : 0
  })
  const change = computed(() => {
    const before = run()?.previous
    return before?.length ? overall() - average(before) : 0
  })
  return (
    <View class={`min-w-0 gap-4 ${props.class ?? ''}`} style={props.style}>
      <If when={selected()} else={<Text accessibilityLiveRegion="polite" class="text-sm text-muted-foreground">{request().cards.length ? 'Simulating matchups…' : 'Add cards to simulate.'}</Text>}>
        {(active) => (
          <View class="min-w-0 gap-4">
            <View class="min-w-0 flex-row flex-wrap items-center justify-between gap-3">
              <View class="min-w-0 flex-row flex-wrap items-center gap-2">
                <Text class="text-[40px] font-bold text-foreground" style={{ fontVariant: 'tabular-nums' }}>{`${overall()}%`}</Text>
                <View class="gap-1">
                  <Text class="text-sm text-muted-foreground">average win rate</Text>
                  <If when={change() !== 0}>
                    <Text class="text-xs font-semibold" style={{ color: color(change() > 0 ? 'success' : 'danger') }}>{`${signed(change())} since last swap`}</Text>
                  </If>
                </View>
              </View>
              <Button label="Run again" icon="refresh-cw" variant="outline" size="sm" action={() => salt.update(n => n + 1)} />
            </View>
            <View class="min-w-0 gap-1" role="list" accessibilityLabel="Opponent matchups">
              <Each of={run()?.results ?? []} key={row => row.archetype}>
                {(row) => <MatchupRow result={row()} selected={row().archetype === active().archetype} pick={picked.set}
                  before={run()?.previous?.find(before => before.archetype === row().archetype)?.winRate} />}
              </Each>
            </View>
            <MatchupDetail result={active()} />
            <Text class="text-xs text-muted-foreground">Toy model of elixir, hand cycle and counters, scored against a typical ladder deck. Not real match data.</Text>
          </View>
        )}
      </If>
    </View>
  )
}
