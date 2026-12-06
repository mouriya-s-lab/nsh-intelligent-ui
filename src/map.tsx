import { Button, Dialog, Select } from 'nsh/base'
import { Canvas, Image, Text, View, batch, computed, effect, signal, windowSize, type GestureResponderEvent, type Point, type Size } from 'nsh'
import type { Look } from './appearance'
import { boundsOf, clamp, fit, frameOf, locate, minimumZoom, move, pinIcon, placesOf, validCoordinate, type Camera, type Frame, type MapMarkerData } from './map/geography'
import { drawAtlas, drawRoute, showsLand, traceRoute } from './map/paint'
import { drivingRequest, loadDrivingRoute, sameTiles, tileRange, tileTemplate, tileZoom, tilesFor, type MapRouteSource, type MapTileSource, type Tile } from './map/providers'

export type { MapMarkerData } from './map/geography'
export type { MapRouteSource, MapTileSource } from './map/providers'

export type MapProps = Look & {
  markers: readonly MapMarkerData[]
  route?: boolean
  selected?: string
  onSelectedChange?: (label: string) => void
  height?: number
  tiles?: MapTileSource
  streetRoute?: MapRouteSource
}

export type MapMarkerProps = MapMarkerData & Look & {
  ordinal?: number
  selected?: boolean
  onSelectedChange?: (label: string) => void
}

const focus = 'cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring'
const chip = 'min-h-8 min-w-8 items-center justify-center rounded-full border border-border bg-card px-2.5'
const labelClass = 'text-xs font-semibold text-card-foreground'
const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const

function describe(marker: MapMarkerData) {
  return [marker.label, marker.category?.trim(), `${marker.lat.toFixed(4)}°, ${marker.lng.toFixed(4)}°`].filter(Boolean).join(' · ')
}

function PlacePin(props: MapMarkerProps & { activate: () => void }) {
  const icon = computed(() => pinIcon(props.icon))
  return (
    <Button
      onPress={props.activate}
      selected={props.selected}
      accessibilityLabel={props.label}
      accessibilityDescription={describe(props)}
      tooltip={describe(props)}
      class={`${focus} self-start items-center gap-0.5 rounded-lg ${props.class ?? ''}`}
      style={props.style}
    >
      <View class={`h-[34px] w-[34px] items-center justify-center rounded-full border-2 ${props.selected ? 'border-ring' : 'border-background'} ${icon() ? 'bg-card' : 'bg-foreground'}`}>
        <Text style={{ fontSize: icon() ? 18 : 13 }} class={icon() ? 'text-card-foreground' : 'font-semibold text-background'}>{icon() ?? String(props.ordinal ?? 1)}</Text>
      </View>
      <Text class="max-w-[132px] rounded bg-card px-1 text-center text-xs font-semibold text-card-foreground" style={{ numberOfLines: 1 }}>{props.label}</Text>
    </Button>
  )
}

export function MapMarker(props: MapMarkerProps) {
  const local = signal(false)
  function select() {
    if (!('selected' in props)) local.set(true)
    props.onSelectedChange?.(props.label)
  }
  return (
    <If when={props.label.trim() && validCoordinate(props.lat, props.lng)}>
      <PlacePin {...props} selected={'selected' in props ? props.selected : local()} activate={select} />
    </If>
  )
}

function MapTool(props: { text: string; label: string; press: () => void; disabled?: boolean; expanded?: boolean }) {
  return (
    <Button class={`${chip} ${focus} hover:bg-accent active:bg-muted disabled:opacity-40`} accessibilityLabel={props.label} tooltip={props.label} onPress={props.press} disabled={props.disabled} expanded={props.expanded}>
      <Text class={labelClass}>{props.text}</Text>
    </Button>
  )
}

function RasterTile(props: { tile: Tile; frame: Frame }) {
  const failed = signal(false)
  const side = () => props.frame.span / 2 ** props.tile.z
  return (
    <View accessibilityElementsHidden style={{ position: 'absolute', pointerEvents: 'none', left: props.tile.x * side() - props.frame.left, top: props.tile.y * side() - props.frame.top, width: side(), height: side(), alignItems: 'center', justifyContent: 'center' }}>
      <Image src={props.tile.url} style={{ ...fill, objectFit: 'fill' }} fadeDuration={0} onLoad={() => failed.set(false)} onError={() => failed.set(true)} />
      <If when={failed()}><Text class="rounded bg-card px-1 text-xs text-muted-foreground">Tile unavailable</Text></If>
    </View>
  )
}

type Contact = { center: Point; distance: number; count: number }

function contact(event: GestureResponderEvent): Contact {
  const a = event.touches[0] ?? event
  const b = event.touches[1]
  if (!b) return { center: { x: a.locationX, y: a.locationY }, distance: 0, count: 1 }
  return {
    center: { x: (a.locationX + b.locationX) / 2, y: (a.locationY + b.locationY) / 2 },
    distance: Math.hypot(a.locationX - b.locationX, a.locationY - b.locationY), count: 2,
  }
}

type Road = { url: string; kind: 'street'; points: Point[] } | { url: string; kind: 'unavailable' }

export function Map(props: MapProps) {
  const localSelection = signal<string>()
  const group = signal('')
  const expanded = signal(false)
  const info = signal(false)
  const manual = signal<Camera>()
  const road = signal<Road>()
  const places = computed(() => placesOf(props.markers))
  const categories = computed(() => {
    const distinct = new Set<string>()
    for (const p of places()) if (p.category) distinct.add(p.category)
    return [...distinct]
  })
  const category = computed(() => categories().length > 1 && categories().includes(group()) ? group() : '')
  const options = computed(() => [{ title: 'All places', value: '' }, ...categories().map(c => ({ title: c, value: c }))])
  const visible = computed(() => {
    const chosen = category()
    return chosen ? places().filter(p => p.category === chosen) : places()
  })
  const bounds = computed(() => boundsOf(visible()))
  const selected = () => 'selected' in props ? props.selected : localSelection()
  const detail = computed(() => {
    const label = selected()
    if (!label) return ''
    const matches = visible().filter(p => p.label === label)
    return matches.length > 1 ? `${label} · ${matches.length} matching places` : matches.length ? describe(matches[0]) : ''
  })
  const template = computed(() => tileTemplate(props.tiles))
  const maxZoom = () => template() ? tileZoom(props.tiles) : 19
  const request = computed(() => props.route ? drivingRequest(props.streetRoute, visible()) : undefined)
  const inlineHeight = () => Math.min(clamp(props.height ?? 400, 200, 720), Math.max(280, windowSize().width * 0.82))

  effect(() => {
    const url = request()
    if (!url) return
    const controller = new AbortController()
    const start = setTimeout(async () => {
      let points: Point[] | undefined
      try { points = await loadDrivingRoute(url, controller.signal) } catch { points = undefined }
      if (!controller.signal.aborted) road.set(points ? { url, kind: 'street', points } : { url, kind: 'unavailable' })
    }, 700)
    return () => { clearTimeout(start); controller.abort() }
  })

  const currentRoad = computed(() => {
    const result = road()
    return result && result.url === request() ? result : undefined
  })
  const street = () => currentRoad()?.kind === 'street'
  const line = computed(() => {
    if (!props.route || visible().length < 2) return undefined
    const result = currentRoad()
    return traceRoute(result?.kind === 'street' ? result.points : visible())
  })
  const routeNote = computed(() => {
    if (!props.route || visible().length < 2) return ''
    if (street()) return `Driving route · ${props.streetRoute?.attribution}`
    if (!props.streetRoute) return 'Direct connections · no street router configured'
    if (visible().length > 25) return 'Direct connections · driving routes support up to 25 stops'
    return request() && !currentRoad() ? 'Direct connections · loading street route' : 'Direct connections · street route unavailable'
  })

  function choose(label: string) {
    batch(() => {
      if (!('selected' in props)) localSelection.set(label)
      expanded.set(false)
      props.onSelectedChange?.(label)
    })
  }

  function Surface() {
    const size = signal<Size>({ width: 0, height: 0 })
    const camera = computed(() => {
      const c = manual() ?? fit(bounds(), size(), maxZoom())
      return c.zoom <= maxZoom() ? c : { ...c, zoom: maxZoom() }
    })
    const frame = computed(() => frameOf(camera(), size()))
    const range = computed(() => template() ? tileRange(frame(), camera().zoom) : undefined, { equals: sameTiles })
    const tiles = computed(() => tilesFor(template(), range()))
    const centered = () => ({ x: size().width / 2, y: size().height / 2 })
    function navigate(from: Point, to: Point, zoomBy: number) {
      const c = camera()
      manual.set(move(c, size(), from, to, clamp(c.zoom + zoomBy, minimumZoom(size()), maxZoom())))
    }
    function zoom(by: number, at = centered()) { navigate(at, at, by) }
    function key(key: string) {
      const from = centered()
      switch (key) {
        case 'ArrowLeft': return navigate(from, { x: from.x + 64, y: from.y }, 0)
        case 'ArrowRight': return navigate(from, { x: from.x - 64, y: from.y }, 0)
        case 'ArrowUp': return navigate(from, { x: from.x, y: from.y + 64 }, 0)
        case 'ArrowDown': return navigate(from, { x: from.x, y: from.y - 64 }, 0)
        case '+': case '=': return zoom(1)
        case '-': return zoom(-1)
        case 'Home': return manual.set(undefined)
      }
    }
    let previous: Contact | undefined
    function drag(event: GestureResponderEvent) {
      const next = contact(event)
      if (previous && previous.count === next.count) {
        const by = previous.distance && next.distance ? Math.log2(next.distance / previous.distance) : 0
        navigate(previous.center, next.center, by)
      }
      previous = next
    }
    const attribution = () => template() ? props.tiles?.attribution : props.tiles ? 'Invalid tile source · offline map' : showsLand(frame()) ? 'Natural Earth · offline atlas' : 'Coordinate grid · offline'
    return (
      <View class="relative flex-1 min-h-0 min-w-0 overflow-hidden rounded-xl border border-border bg-card" role="region" accessibilityLabel="Map">
        <View class="flex-row flex-wrap items-center gap-1.5 p-1.5">
          <If when={categories().length > 1}>
            <Select items={options()} value={category()} accessibilityLabel="Filter places" onChange={({ value }) => batch(() => { group.set(value ?? ''); manual.set(undefined) })}
              trigger={<View class={`${chip} max-w-[150px]`}><Text style={{ numberOfLines: 1 }} class={labelClass}>{category() || 'All places'} ▾</Text></View>}
              popupClass="rounded-lg border border-border bg-popover p-1" itemClass="rounded-md px-3 py-2 text-popover-foreground focus:bg-accent selected:bg-muted" />
          </If>
          <MapTool text="Fit" label="Show every visible place" press={() => manual.set(undefined)} disabled={!visible().length} />
          <MapTool text="Info" label="About this map" expanded={info()} press={() => info.update(v => !v)} />
          <View class="flex-1" />
          <MapTool text={expanded() ? 'Collapse' : 'Expand'} label={expanded() ? 'Collapse map' : 'Expand map'} expanded={expanded()} press={() => expanded.update(v => !v)} />
        </View>
        <View class="relative flex-1 min-h-0 overflow-hidden" onLayout={({ bounds: box }) => size.set(box.size)}>
          <Canvas accessibilityElementsHidden style={{ ...fill, pointerEvents: 'none' }} draw={ctx => { const f = frame(); if (f.width && f.height) drawAtlas(ctx, f) }} />
          <Each of={tiles()} key={t => t.key}>{t => <RasterTile tile={t()} frame={frame()} />}</Each>
          <Canvas accessibilityElementsHidden style={{ ...fill, pointerEvents: 'none' }} draw={ctx => { const f = frame(); if (f.width && f.height) drawRoute(ctx, f, line(), street()) }} />
          <View
            style={{ ...fill, cursor: 'grab' }} focusable role="region" accessibilityLabel="Map navigation" accessibilityHint="Use the arrow keys to pan. Plus and minus zoom; Home fits all visible places."
            onKeyDown={e => key(e.key)}
            onPinch={e => { if (e.delta > -1 && e.delta !== 0) zoom(Math.log2(1 + e.delta), e.position) }}
            onMoveShouldSetResponder={(e, g) => (e.pointerType !== 'touch' || expanded() || e.touches.length > 1) && (e.touches.length > 1 || Math.hypot(g.dx, g.dy) > 3)}
            onResponderGrant={e => { previous = contact(e); return true }} onResponderMove={drag}
            onResponderRelease={() => { previous = undefined }} onResponderTerminate={() => { previous = undefined }}
          />
          <Each of={visible()} key={p => p.ordinal}>{p => {
            const pos = computed(() => locate(p(), frame()))
            const onMap = () => size().width > 0 && pos().x >= 0 && pos().x <= size().width && pos().y >= 0 && pos().y <= size().height
            return <If when={onMap()}>
              <PlacePin label={p().label} category={p().category} lat={p().lat} lng={p().lng} icon={p().icon} ordinal={p().ordinal} selected={p().label === selected()} activate={() => choose(p().label)}
                style={{ position: 'absolute', left: pos().x, top: pos().y - 17, translate: '-50% 0', zIndex: p().label === selected() ? 2 : 1 }} />
            </If>
          }}</Each>
          <If when={!places().length}><View class="absolute self-center rounded-md bg-card px-3 py-2" style={{ top: '40%', pointerEvents: 'none' }}><Text class="text-sm text-muted-foreground">No places to show</Text></View></If>
          <View class="absolute bottom-2 right-2 gap-1" style={{ zIndex: 3, pointerEvents: 'box-none' }}>
            <MapTool text="+" label="Zoom in" disabled={camera().zoom >= maxZoom()} press={() => zoom(1)} />
            <MapTool text="−" label="Zoom out" disabled={camera().zoom <= minimumZoom(size())} press={() => zoom(-1)} />
          </View>
          <If when={info()}>
            <View class="absolute left-2 top-2 max-w-[260px] gap-1 rounded-lg border border-border bg-card p-2" style={{ zIndex: 4 }}>
              <Text class="text-xs text-card-foreground">Drag to explore. On a touchscreen use two fingers, or expand to drag with one. Select a pin to see its coordinates.</Text>
              <If when={props.route}><Text class="text-xs text-muted-foreground">Dashed lines connect stops in order. A solid line follows a driving route, not turn-by-turn directions.</Text></If>
            </View>
          </If>
        </View>
        <View class="gap-0.5 px-2 py-1">
          <If when={detail()}><Text accessibilityLiveRegion="polite" class="text-xs font-semibold text-card-foreground" style={{ numberOfLines: 1 }}>{detail()}</Text></If>
          <If when={routeNote()}><Text accessibilityLiveRegion="polite" class="text-xs text-muted-foreground">{routeNote()}</Text></If>
          <Text class="text-xs text-muted-foreground">{attribution()}</Text>
        </View>
      </View>
    )
  }

  return (
    <View class={`min-w-0 ${props.class ?? ''}`} style={[{ height: inlineHeight() }, props.style]}>
      <If when={expanded()} else={<Surface />}>
        <Dialog open accessibilityLabel="Expanded map" animation="none" onOpenChange={({ open }) => expanded.set(open)} class="absolute inset-3 rounded-xl bg-card" backdropClass="bg-background">
          <Surface />
        </Dialog>
      </If>
    </View>
  )
}
