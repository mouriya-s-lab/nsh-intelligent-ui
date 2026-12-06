import { Button, Dialog, Select } from 'nsh/base'
import { Scroll, Text, View, batch, cleanup, colorScheme, computed, effect, platform, signal, windowSize } from 'nsh'
import type { Look } from './appearance'
import { pinIcon, placesOf, validCoordinate, type BasemapStatus, type Camera, type Line, type MapMarkerData, type MapRouteSource, type MapTileSource, type Position, type ViewerState } from './map/model'
import { drivingRequest, loadDrivingRoute, selectBasemap } from './map/providers'
import { MapViewport, type ViewportSource } from './map/viewport'

export type { MapMarkerData, MapRouteSource, MapTileSource } from './map/model'

export type MapProps = Look & {
  markers?: readonly MapMarkerData[]
  offline?: boolean
  allowBrowserNetwork?: boolean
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

function locationDetail(marker: MapMarkerData) {
  const coords = `${marker.lat.toFixed(4)}°, ${marker.lng.toFixed(4)}°`
  const category = marker.category?.trim()
  return category ? `${category} · ${coords}` : coords
}

function describe(marker: MapMarkerData) {
  return `${marker.label} · ${locationDetail(marker)}`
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

type Road = { url: string; kind: 'street'; points: readonly Position[] } | { url: string; kind: 'unavailable' }

function streetRoute(request: () => string | undefined) {
  const road = signal<Road>()
  const cache = new globalThis.Map<string, readonly Position[]>()
  effect(() => {
    const url = request()
    if (!url) {
      road.set(undefined)
      return
    }
    const saved = cache.get(url)
    if (saved) {
      road.set({ url, kind: 'street', points: saved })
      return
    }
    road.set(undefined)
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      if (request() !== url || controller.signal.aborted) return
      let points: Position[] | undefined
      try { points = await loadDrivingRoute(url, controller.signal) } catch { points = undefined }
      if (controller.signal.aborted || request() !== url) return
      if (!points) {
        road.set({ url, kind: 'unavailable' })
        return
      }
      if (cache.size >= 64) {
        const oldest = cache.keys().next()
        if (!oldest.done) cache.delete(oldest.value)
      }
      cache.set(url, points)
      road.set({ url, kind: 'street', points })
    }, 700)
    return () => { clearTimeout(timer); controller.abort() }
  })
  return computed(() => {
    const current = road()
    return current?.url === request() ? current : undefined
  })
}

export function Map(props: MapProps) {
  const localSelection = signal<string>()
  const group = signal('')
  const expanded = signal(false)
  const info = signal(false)
  const camera = signal<Camera>()
  const fitRequest = signal(0)
  const network = computed(() => {
    if (props.offline === true) return 'offline'
    return platform.os === 'web' && props.allowBrowserNetwork !== true ? 'browser-disabled' : 'allowed'
  })
  const basemap = computed(() => selectBasemap(props.tiles, network() !== 'allowed'))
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
  const selected = computed(() => {
    const label = 'selected' in props ? props.selected : localSelection()
    return label ? visible().filter(p => p.label === label) : []
  })
  const selectedLabel = computed(() => selected()[0]?.label)
  const detail = computed(() => {
    const matches = selected()
    return matches.length > 1 ? `${matches[0].label} · ${matches.length} matching places` : matches.length ? describe(matches[0]) : ''
  })
  const request = computed(() => props.route && network() === 'allowed' ? drivingRequest(props.streetRoute, visible()) : undefined)
  const road = streetRoute(request)
  const line = computed<Line>(() => {
    if (!props.route || visible().length < 2) return { kind: 'none' }
    const result = road()
    if (result?.kind === 'street') return { kind: 'street', points: result.points }
    return { kind: 'direct', points: visible().map<Position>(p => [p.lng, p.lat]) }
  })
  const routeNote = computed(() => {
    switch (line().kind) {
      case 'none': return ''
      case 'street': return `Driving route · ${props.streetRoute?.attribution ?? 'OSRM · © OpenStreetMap contributors'}`
      case 'direct': {
        const label = 'Direct connections · not for navigation'
        if (network() !== 'allowed') return label
        if (visible().length > 25) return `${label} · driving routes support up to 25 stops`
        return `${label} · ${request() && !road() ? 'loading driving route' : 'driving route unavailable'}`
      }
    }
  })
  const state = computed<ViewerState>(() => ({
    places: visible(), selected: selectedLabel(), dark: colorScheme() === 'dark', expanded: expanded(),
    basemap: basemap(), line: line(), fitRequest: fitRequest(),
  }))
  const inlineHeight = () => {
    const height = props.height ?? 400
    return Math.min(Math.max(200, Number.isFinite(height) ? height : 400), 720, Math.max(280, windowSize().width * 0.82))
  }

  function refit() {
    camera.set(undefined)
    fitRequest.update(n => n + 1)
  }
  function filter(value: string) {
    if (value !== category()) batch(() => { group.set(value); refit() })
  }

  function Surface(surface: { full: boolean }) {
    const list = signal(false)
    const source = computed<ViewportSource>(previous => {
      const offline = network() !== 'allowed'
      const tiles = offline ? undefined : props.tiles
      if (previous && previous.offline === offline && previous.tiles?.urlTemplate === tiles?.urlTemplate &&
        previous.tiles?.attribution === tiles?.attribution && Object.is(previous.tiles?.maxZoom, tiles?.maxZoom)) return previous
      return { offline, tiles: tiles && { urlTemplate: tiles.urlTemplate, attribution: tiles.attribution, maxZoom: tiles.maxZoom } }
    })
    const reported = signal<{ source: ViewportSource; status: BasemapStatus }>()
    const basemapNote = computed(() => {
      switch (network()) {
        case 'offline': return 'Offline mode · no external downloads'
        case 'browser-disabled': return 'Browser map data is off by default · no external downloads'
      }
      if (list()) return ''
      if (basemap().kind === 'none') return 'Basemap unavailable · invalid tile source'
      const result = reported()
      switch (result && result.source === source() ? result.status : undefined) {
        case 'vector': return 'Vector basemap · OpenFreeMap · OpenMapTiles · © OpenStreetMap contributors'
        case 'raster': {
          const sources = colorScheme() === 'dark' ? 'Esri, HERE, Garmin' :
            'Esri, HERE, Garmin, USGS, Intermap, INCREMENT P, NRCAN, Esri Japan, METI, Esri China (Hong Kong), NOSTRA'
          return `Raster fallback · Powered by Esri · Sources: ${sources}, © OpenStreetMap contributors, and the GIS User Community`
        }
        case 'custom': return `Custom basemap · ${source().tiles?.attribution}`
        case 'unavailable': return 'Basemap unavailable · could not load map data from the provider'
        case 'loading': case 'offline': case undefined: return 'Loading basemap…'
      }
    })
    function choose(label: string) {
      if (surface.full !== expanded() || !visible().some(p => p.label === label)) return
      batch(() => {
        if (!('selected' in props)) localSelection.set(label)
        expanded.set(false)
        props.onSelectedChange?.(label)
      })
    }
    function PlaceList(fallback: { reason: string }) {
      list.set(true)
      cleanup(() => list.set(false))
      return (
        <Scroll class="min-h-0 flex-1 bg-muted" contentClass="gap-2 p-3" accessibilityLabel="Places list">
          <Text class="text-sm font-semibold text-foreground">Places list</Text>
          <Text accessibilityLiveRegion="polite" class="text-xs text-muted-foreground">{fallback.reason}</Text>
          <View role="list" class="gap-1">
            <Each of={visible()} key={p => p.ordinal}>{p => (
              <Button class={`${focus} min-h-10 flex-row items-center gap-2 rounded-md border px-2 py-1.5 ${p().label === selectedLabel() ? 'border-ring bg-accent' : 'border-border bg-card'}`}
                accessibilityLabel={p().label} accessibilityDescription={describe(p())} selected={p().label === selectedLabel()} onPress={() => choose(p().label)}>
                <View class="h-7 w-7 items-center justify-center rounded-full bg-muted"><Text class={labelClass}>{p().icon ?? String(p().ordinal)}</Text></View>
                <View class="min-w-0 flex-1">
                  <Text class="text-sm font-semibold text-card-foreground">{p().label}</Text>
                  <Text class="text-xs text-muted-foreground">{locationDetail(p())}</Text>
                </View>
              </Button>
            )}</Each>
          </View>
        </Scroll>
      )
    }
    return (
      <View class="min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-card" role="region" accessibilityLabel="Map">
        <View class="flex-row flex-wrap items-center gap-1.5 p-1.5">
          <If when={categories().length > 1}>
            <Select items={options()} value={category()} accessibilityLabel="Filter places" onChange={({ value }) => filter(value ?? '')}
              trigger={<View class={`${chip} max-w-[150px]`}><Text style={{ numberOfLines: 1 }} class={labelClass}>{category() || 'All places'} ▾</Text></View>}
              popupClass="rounded-lg border border-border bg-popover p-1" itemClass="rounded-md px-3 py-2 text-popover-foreground focus:bg-accent selected:bg-muted" />
          </If>
          <MapTool text="Fit" label="Show every visible place" press={refit} disabled={list() || !visible().length} />
          <MapTool text="Info" label="About this map" expanded={info()} press={() => info.update(v => !v)} />
          <View class="flex-1" />
          <MapTool text={surface.full ? 'Collapse' : 'Expand'} label={surface.full ? 'Collapse map' : 'Expand map'} expanded={surface.full} press={() => expanded.set(!surface.full)} />
        </View>
        <MapViewport state={state()} source={source()} initialCamera={camera()}
          onCamera={value => { if (surface.full === expanded()) camera.set(value) }} onSelect={choose}
          onStatus={(owner, status) => { if (owner === source()) reported.set({ source: owner, status }) }}
          onCollapse={() => { if (surface.full) expanded.set(false) }}
          fallback={reason => <PlaceList reason={reason} />} />
        <Scroll class="min-h-6 grow-0 shrink-0" style={{ flexBasis: 'auto', maxHeight: '40%' }} contentClass="gap-0.5 px-2 py-1" accessibilityLabel="Map details">
          <If when={!visible().length}><Text accessibilityLiveRegion="polite" class="text-xs text-muted-foreground">No places to show</Text></If>
          <If when={detail()}><Text accessibilityLiveRegion="polite" class={labelClass}>{detail()}</Text></If>
          <If when={routeNote()}><Text accessibilityLiveRegion="polite" class="text-xs text-muted-foreground">{routeNote()}</Text></If>
          <If when={basemapNote()}><Text accessibilityLiveRegion="polite" class="text-xs text-muted-foreground">{basemapNote()}</Text></If>
          <If when={info()}>
            <Text class="text-xs text-card-foreground">{list() ? 'Select a place in the list to see its coordinates.' : 'Drag to pan or use the zoom controls. Select a pin to see its coordinates. Fit shows all visible places.'}</Text>
            <If when={network() === 'offline'}><Text class="text-xs text-muted-foreground">The app set this map to offline. It won’t contact map or routing providers.</Text></If>
            <If when={network() === 'browser-disabled'}><Text class="text-xs text-muted-foreground">The app can enable browser downloads for map tiles and driving routes. Route requests send stop coordinates to the routing provider.</Text></If>
            <If when={props.route}><Text class="text-xs text-muted-foreground">{list() ? 'Places are listed in stop order. The list does not draw a route.' : 'Dashed lines connect stops in order without following roads. A solid line follows roads but gives no turn-by-turn directions.'}</Text></If>
            <If when={basemap().kind === 'vector' || (!props.streetRoute && line().kind === 'street')}>
              <Text class="select-text text-xs text-muted-foreground">© OpenStreetMap contributors · https://www.openstreetmap.org/copyright</Text>
            </If>
          </If>
        </Scroll>
      </View>
    )
  }

  return (
    <View class={`min-w-0 ${props.class ?? ''}`} style={[{ height: inlineHeight() }, props.style]}>
      <If when={expanded()} else={<Surface full={false} />}>
        <Dialog open accessibilityLabel="Expanded map" animation="none" onOpenChange={({ open }) => expanded.set(open)} class="absolute inset-3 rounded-xl bg-card" backdropClass="bg-background">
          <Surface full />
        </Dialog>
      </If>
    </View>
  )
}
