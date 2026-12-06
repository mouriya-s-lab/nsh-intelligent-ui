import { colorScheme, computed, reduceMotion, Text, token, View, type ImageAsset, type ViewStyle } from 'nsh'
import { Avatar, Progress } from 'nsh/base'
import { color, type Look } from '../appearance'
import { Icon } from '../icons'
import { deckStats, findCard, type CardType, type Rarity } from './cards'

type CardSize = 'xs' | 'sm' | 'md' | 'lg'
type CardTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'

export type GameCardProps = Look & {
  name: string
  size?: CardSize
  note?: string
  tone?: CardTone
  art?: ImageAsset
}

export type ElixirMeterProps = Look & { value: number; label?: string }
export type DeckSummaryProps = Look & { cards: readonly string[] }

const rarityColors: Record<Rarity, readonly [string, string]> = {
  Common: ['#a9b6c8', '#6b7a90'],
  Rare: ['#f4b860', '#d9822b'],
  Epic: ['#c38cf2', '#8a3fd1'],
  Legendary: ['#f2a7e4', '#19a7b8'],
  Champion: ['#ffe27a', '#c79a12'],
}
const darkCommon = ['#8f9cb0', '#56637a'] as const
const monogramSize: Record<CardSize, number> = { xs: 17, sm: 20, md: 30, lg: 44 }
const typeIcon: Record<CardType, string> = { Troop: 'swords', Spell: 'sparkles', Building: 'castle' }
const segments = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

function tileGradient(rarity?: Rarity) {
  const [top, bottom] = !rarity ? [token('muted'), token('border')]
    : rarity === 'Common' && colorScheme() === 'dark' ? darkCommon : rarityColors[rarity]
  return `radial-gradient(ellipse at 30% 0%, #ffffff59, transparent 60%), linear-gradient(155deg, ${top}, ${bottom})`
}

function frameColor(tone?: CardTone) {
  switch (tone) {
    case 'success': return color('success')
    case 'warning': return '#e0a100'
    case 'danger': return token('destructive')
    case 'info': return token('chart-1')
    case 'neutral':
    case undefined: return undefined
  }
}

function monogram(name: string) {
  const [first = '?', second] = name.replace(/[^a-zA-Z0-9 -]/g, '').split(/[ -]+/).filter(Boolean)
  return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase()
}

const drops = {
  xs: { box: { left: 3, top: 3, width: 18, height: 21 }, fontSize: 10 },
  sm: { box: { left: 4, top: 4, width: 20, height: 23 }, fontSize: 11 },
  md: { box: { left: 6, top: 6, width: 26, height: 30 }, fontSize: 14 },
  meter: { box: { width: 34, height: 40 }, fontSize: 15 },
}

function Drop(props: { value: string | number; size: keyof typeof drops }) {
  return (
    <View
      class="items-center justify-center rounded-full"
      style={{
        position: props.size === 'meter' ? 'relative' : 'absolute',
        ...drops[props.size].box,
        backgroundColor: '#c42fbf',
        backgroundImage: 'radial-gradient(circle at 35% 30%, #ff7ae6, #c42fbf)',
        boxShadow: `0 0 0 ${props.size === 'xs' ? 1.5 : 2}px white, 0 2px 4px #00000040`,
      }}
    >
      <Text style={{ fontSize: drops[props.size].fontSize, color: '#fff', fontWeight: 800, fontVariant: 'tabular-nums', textShadow: '0 1px 0 #0000004d' }}>
        {props.value}
      </Text>
    </View>
  )
}

function CardBadge(props: { icon: string; flying?: boolean; small: boolean }) {
  const inset = () => props.small ? 4 : 6
  const diameter = () => props.small ? 18 : 22
  const glyphSize = () => props.small || props.flying ? 12 : 14
  return (
    <View
      class="absolute items-center justify-center rounded-full"
      style={{
        left: props.flying ? inset() : undefined, right: props.flying ? undefined : inset(), bottom: inset(),
        width: diameter(), height: diameter(), backgroundColor: props.flying ? '#ffffff4d' : '#00000040',
      }}
    >
      <Icon name={props.icon} color="#ffffff" size="sm" style={{ width: glyphSize(), height: glyphSize() }} />
    </View>
  )
}

export function GameCard(props: GameCardProps) {
  const card = computed(() => findCard(props.name))
  const size = () => props.size ?? 'md'
  const tileRadius = () => size() === 'xs' ? 9 : 12
  const showMeta = () => !card() || size() === 'md' || size() === 'lg'
  const frame = computed(() => card() ? frameColor(props.tone) : undefined)
  const title = computed(() => {
    const entry = card()
    return entry ? `${entry.name} · ${entry.elixir} elixir · ${entry.rarity} ${entry.type}` : `${props.name ?? ''} · Unknown card`
  })
  const dimmed = () => card() && props.tone === 'danger' ? 0.55 : 1
  return (
    <View
      class={`w-full min-w-0 gap-[6px] ${props.class ?? ''}`}
      style={props.style}
      accessible
      role="group"
      accessibilityLabel={title()}
      accessibilityDescription={[card()?.flies ? 'Flying' : '', card() && showMeta() ? props.note : ''].filter(Boolean).join('. ') || undefined}
      tooltip={title()}
    >
      <Avatar
        name={card()?.name ?? props.name}
        accessibilityLabel=""
        src={card() ? props.art : undefined}
        class="w-full"
        style={{ aspectRatio: 5 / 6, borderRadius: tileRadius(), outlineWidth: frame() ? 3 : 0, outlineColor: frame(), outlineStyle: 'solid' }}
        imageStyle={{ objectFit: 'contain', opacity: dimmed(), filter: 'drop-shadow(0 2px 4px #0000002e)' }}
        fallbackStyle={{ borderRadius: tileRadius(), overflow: 'hidden', backgroundImage: tileGradient(card()?.rarity), boxShadow: 'inset 0 0 0 2px #ffffff59, 0 2px 6px #0000001f' }}
        fallback={
          <View class="relative w-full h-full items-center justify-center">
            <Text style={{ color: card() ? '#fff' : token('muted-foreground'), opacity: dimmed(), fontSize: monogramSize[size()], fontWeight: 800, paddingTop: size() === 'xs' ? 10 : 0, textShadow: '0 2px 0 #00000040' }}>
              {monogram(card()?.name ?? '')}
            </Text>
            <If when={size() === 'xs' ? null : card()}>
              {(entry) => <CardBadge icon={typeIcon[entry().type]} small={size() === 'sm'} />}
            </If>
            <If when={size() !== 'xs' && card()?.flies}>
              <CardBadge icon="feather" flying small={size() === 'sm'} />
            </If>
          </View>
        }
      >
        <If when={card()}>
          {(entry) => <Drop value={entry().elixir} size={size() === 'xs' ? 'xs' : size() === 'sm' ? 'sm' : 'md'} />}
        </If>
      </Avatar>
      <If when={!card() || size() !== 'xs'}>
        <Text class="text-foreground text-center" style={{ numberOfLines: 1, fontSize: size() === 'sm' ? 11 : 13, lineHeight: size() === 'sm' ? 14 : 16, fontWeight: 640 }}>
          {card()?.name ?? props.name ?? ''}
        </Text>
      </If>
      <If when={showMeta()}>
        <Text class="text-muted-foreground text-center" style={{ marginTop: -4, numberOfLines: 1, fontSize: 11, lineHeight: 14 }}>
          {card() ? props.note || `${card()?.rarity} ${card()?.type.toLowerCase()}` : 'Unknown card'}
        </Text>
      </If>
    </View>
  )
}

const indicator: ViewStyle = { height: '100%', backgroundImage: 'linear-gradient(90deg, #c42fbf, #ff7ae6)', transitionProperty: 'width', transitionTimingFunction: 'ease' }

export function ElixirMeter(props: ElixirMeterProps) {
  const value = computed(() => Number.isFinite(props.value) ? Math.min(10, Math.max(0, props.value)) : 0)
  const label = () => props.label ?? 'Average elixir'
  return (
    <View
      class={`flex-1 min-w-0 gap-[10px] ${props.class ?? ''}`}
      style={props.style}
      accessible
      role="progressbar"
      accessibilityLabel={label()}
      accessibilityValue={{ min: 0, max: 10, now: value(), text: `${value().toFixed(1)} out of 10 elixir` }}
    >
      <View class="flex-row items-center gap-[10px]">
        <Drop size="meter" value={value().toFixed(1)} />
        <Text class="min-w-0 shrink text-foreground" style={{ fontSize: 15, fontWeight: 640 }}>{label()}</Text>
      </View>
      <View class="flex-row gap-[3px]" accessibilityElementsHidden>
        <Each of={segments}>
          {(start) => (
            <Progress
              class="min-w-0 flex-1"
              trackClass="w-full h-[12px] overflow-hidden rounded-[3px] bg-foreground/7 dark:bg-foreground/12"
              indicatorStyle={[indicator, { transitionDuration: reduceMotion() ? 0 : 300 }]}
              value={100 * Math.max(0, Math.min(1, value() - start()))}
            />
          )}
        </Each>
      </View>
    </View>
  )
}

function DeckCheck(props: { label: string; cards: readonly string[]; minimum?: number }) {
  const pass = () => props.cards.length >= (props.minimum ?? 1)
  const detail = computed(() => props.cards.join(', ') || 'None')
  return (
    <View
      class={`flex-row items-center min-w-0 gap-2 rounded-[10px] px-[10px] py-2 ${pass() ? 'bg-muted' : 'bg-destructive/10'}`}
      accessible
      role="group"
      accessibilityLabel={`${props.label}: ${pass() ? 'Pass' : 'Fail'}. ${detail()}`}
    >
      <Icon name={pass() ? 'circle-check' : 'triangle-alert'} color={pass() ? color('success') : token('destructive')} size="sm" />
      <Text class="text-foreground" style={{ fontSize: 13, fontWeight: 640 }}>{props.label}</Text>
      <Text class="flex-1 min-w-0 text-right text-muted-foreground" style={{ numberOfLines: 1, fontSize: 13 }} tooltip={detail()}>{detail()}</Text>
    </View>
  )
}

export function DeckSummary(props: DeckSummaryProps) {
  const stats = computed(() => deckStats(props.cards))
  return (
    <View class={`min-w-0 gap-[14px] ${props.class ?? ''}`} style={props.style}>
      <View class="flex-row items-end gap-4">
        <ElixirMeter value={stats().avgElixir} label={stats().style} />
        <View class="items-end border-l border-border pl-4" accessible accessibilityLabel={`4-card cycle: ${stats().cycle} elixir`}>
          <Text class="text-foreground" style={{ fontSize: 28, fontWeight: 760, lineHeight: 30, fontVariant: 'tabular-nums' }}>{stats().cycle}</Text>
          <Text class="text-xs text-muted-foreground">4-card cycle</Text>
        </View>
      </View>
      <View role="list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 6 }}>
        <DeckCheck label="Win condition" cards={stats().winConditions} />
        <DeckCheck label="Air defense" cards={stats().antiAir} minimum={2} />
        <DeckCheck label="Spells" cards={stats().spells} />
        <DeckCheck label="Splash" cards={stats().splash} />
      </View>
    </View>
  )
}
