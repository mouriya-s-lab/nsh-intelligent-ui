import { LngLat, Map as LibreMap, Marker, MercatorCoordinate, NavigationControl, type GeoJSONSource, type LngLatBoundsLike } from 'maplibre-gl'
import type { Basemap, BasemapStatus, Camera, Line, Place, Position, ViewerState } from '../../src/map/model'
import { mapStyle } from './style'
import { startPage, type PageApi } from './transport'

const routeSource = 'nsh-route'
const worldLatitude = new MercatorCoordinate(0, 0).toLngLat().lat
const minZoom = -2

function boundsOf(places: readonly Place[]): LngLatBoundsLike {
  if (!places.length) return [[-180, -worldLatitude], [180, worldLatitude]]
  const longitudes = places.map(p => p.lng).sort((a, b) => a - b)
  let west = longitudes[0]
  let east = longitudes[longitudes.length - 1]
  let largestGap = 360 + west - east
  for (let i = 1; i < longitudes.length; i++) {
    const gap = longitudes[i] - longitudes[i - 1]
    if (gap > largestGap) {
      largestGap = gap
      west = longitudes[i]
      east = longitudes[i - 1] + 360
    }
  }
  let north = places[0].lat
  let south = north
  for (const place of places) {
    north = Math.max(north, place.lat)
    south = Math.min(south, place.lat)
  }
  return [[west, south], [east, north]]
}

function framePlaces(map: LibreMap, places: readonly Place[]) {
  const { clientWidth, clientHeight } = map.getContainer()
  const side = Math.min(72, clientWidth / 5)
  const vertical = Math.min(50, clientHeight / 5)
  map.fitBounds(boundsOf(places), {
    padding: places.length ? { left: side, right: side, top: vertical, bottom: vertical } : 0,
    maxZoom: Math.min(14, map.getMaxZoom()), animate: false, linear: true,
  })
}

function sameLine(a: Line, b: Line) {
  if (a.kind === 'none' || b.kind === 'none') return a.kind === b.kind
  return a.kind === b.kind && a.points.length === b.points.length &&
    a.points.every(([lng, lat], i) => lng === b.points[i][0] && lat === b.points[i][1])
}

function routeData(line: Line): Exclude<Parameters<GeoJSONSource['setData']>[0], string> {
  if (line.kind === 'none' || line.points.length < 2) return { type: 'FeatureCollection', features: [] }
  const parts: Position[][] = []
  let part = [line.points[0]]
  for (let i = 1; i < line.points.length; i++) {
    const point = line.points[i]
    const [prevLng, prevLat] = line.points[i - 1]
    const delta = point[0] - prevLng
    if (Math.abs(delta) > 180) {
      const edge = delta < 0 ? 180 : -180
      const distance = delta + 2 * edge
      const lat = distance === 0 ? prevLat : prevLat + (point[1] - prevLat) * ((edge - prevLng) / distance)
      if (prevLng !== edge) part.push([edge, lat])
      if (part.length > 1) parts.push(part)
      part = [[-edge, lat]]
      if (point[0] === -edge && point[1] === lat) continue
    }
    part.push(point)
  }
  if (part.length > 1) parts.push(part)
  return { type: 'Feature', properties: { kind: line.kind }, geometry: { type: 'MultiLineString', coordinates: parts } }
}

function installRoute(map: LibreMap, state: ViewerState) {
  map.addSource(routeSource, { type: 'geojson', data: routeData(state.line) })
  for (const kind of ['street', 'direct'] as const) {
    map.addLayer({
      id: `${routeSource}-${kind}`, type: 'line', source: routeSource,
      filter: ['==', ['get', 'kind'], kind],
      layout: { 'line-join': 'round', 'line-cap': kind === 'street' ? 'round' : 'butt' },
      paint: {
        'line-color': state.dark ? '#f3f4f5' : '#27292d', 'line-width': kind === 'street' ? 3.2 : 2.5,
        ...(kind === 'direct' ? { 'line-dasharray': [3, 2] } : {}),
      },
    })
  }
}

type Pin = { marker: Marker, button: HTMLButtonElement, badge: HTMLSpanElement, label: HTMLSpanElement, place: Place | undefined }

function makePin(map: LibreMap, api: PageApi): Pin {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'nsh-map-pin'
  const badge = document.createElement('span')
  badge.className = 'nsh-map-pin-badge'
  badge.setAttribute('aria-hidden', 'true')
  const label = document.createElement('span')
  label.className = 'nsh-map-pin-label'
  button.append(badge, label)
  const marker = new Marker({ element: button, anchor: 'center' })
  const pin: Pin = { marker, button, badge, label, place: undefined }
  button.addEventListener('click', event => {
    event.stopPropagation()
    if (pin.place) api.select(pin.place.label)
  })
  button.addEventListener('dblclick', event => event.stopPropagation())
  button.addEventListener('focus', () => {
    const center = marker.getLngLat()
    const { x, y } = map.project(center)
    const { clientWidth, clientHeight } = map.getContainer()
    if (x < 0 || x > clientWidth || y < 0 || y > clientHeight) map.panTo(center, { animate: false })
  })
  return pin
}

function syncPins(map: LibreMap, pins: Map<number, Pin>, state: ViewerState, api: PageApi) {
  const visible = new Set<number>()
  for (const place of state.places) {
    const { ordinal, label, lng, lat, icon, category } = place
    visible.add(ordinal)
    let pin = pins.get(ordinal)
    if (!pin) {
      pin = makePin(map, api)
      pins.set(ordinal, pin)
    }
    const before = pin.place
    if (!before || lng !== before.lng || lat !== before.lat) pin.marker.setLngLat([lng, Math.max(-worldLatitude, Math.min(worldLatitude, lat))])
    if (!before || icon !== before.icon) {
      pin.badge.textContent = icon ?? String(ordinal)
      pin.badge.classList.toggle('is-numbered', !icon)
    }
    if (!before || label !== before.label) {
      pin.label.textContent = label
      pin.button.setAttribute('aria-label', label)
    }
    if (!before || label !== before.label || category !== before.category || lng !== before.lng || lat !== before.lat) {
      const description = `${category ? `${category} · ` : ''}${lat.toFixed(4)}°, ${lng.toFixed(4)}°`
      pin.button.title = `${label} · ${description}`
      pin.button.setAttribute('aria-description', description)
    }
    const pressed = String(label === state.selected)
    if (pin.button.getAttribute('aria-pressed') !== pressed) pin.button.setAttribute('aria-pressed', pressed)
    pin.place = place
    if (!before) pin.marker.addTo(map)
  }
  for (const [ordinal, pin] of pins) {
    if (visible.has(ordinal)) continue
    pin.place = undefined
    if (document.activeElement === pin.button) map.getCanvas().focus({ preventScroll: true })
    pin.marker.remove()
    pins.delete(ordinal)
  }
}

function maxZoom(basemap: Basemap) {
  return basemap.kind === 'custom' ? basemap.maxZoom : 19
}

function viewer(initial: ViewerState, camera: Camera | undefined, api: PageApi) {
  let state = initial
  let provider: Exclude<BasemapStatus, 'loading'> = state.basemap.kind === 'none' ? 'offline' : state.basemap.kind
  let baseStyle = mapStyle(state.basemap, state.dark, false)
  const coarse = window.matchMedia('(pointer: coarse)')
  const map = new LibreMap({
    container: 'map', style: baseStyle, center: camera?.center ?? [0, 0], zoom: camera?.zoom ?? 0,
    minZoom, maxZoom: maxZoom(state.basemap), attributionControl: false, scrollZoom: false, dragRotate: false,
    transformConstrain: (center, zoom) => ({
      center: Math.abs(center.lat) <= worldLatitude ? center : new LngLat(center.lng, Math.sign(center.lat) * worldLatitude),
      zoom: Math.max(minZoom, Math.min(maxZoom(state.basemap), zoom)),
    }),
    pitchWithRotate: false, touchPitch: false, maxPitch: 0, cooperativeGestures: !state.expanded && coarse.matches,
  })
  map.touchZoomRotate.disableRotation()
  map.keyboard.disableRotation()
  map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right')
  const pins = new Map<number, Pin>()
  const surface = map.getContainer()
  const events = new AbortController()
  let framing: Camera['framing'] | 'pending-fit' = camera?.framing ?? 'pending-fit'
  let phase: 'worker' | 'frame' | 'ready' | 'closed' = 'worker'
  let tileReady = false
  let reported: BasemapStatus | undefined

  function report() {
    if (phase !== 'ready') return
    const status = tileReady || provider === 'offline' || provider === 'unavailable' ? provider : 'loading'
    if (status !== reported) {
      reported = status
      api.status(status)
    }
  }
  function dispose() {
    if (events.signal.aborted) return
    phase = 'closed'
    events.abort()
    for (const pin of pins.values()) pin.marker.remove()
    pins.clear()
    map.remove()
  }
  function fatal(reason: string) {
    if (phase === 'closed') return
    phase = 'closed'
    api.fatal(reason)
    queueMicrotask(dispose)
  }
  function changeStyle() {
    tileReady = false
    if (phase === 'frame') phase = 'worker'
    baseStyle = mapStyle(provider === 'unavailable' ? { kind: 'none' } : state.basemap, state.dark, provider === 'raster')
    map.setStyle(baseStyle, { diff: false })
    report()
  }
  function fit() {
    framing = 'pending-fit'
    if (!surface.clientWidth || !surface.clientHeight) return
    framePlaces(map, state.places)
    framing = 'fit'
    sendCamera()
  }
  function gestures() {
    const cooperative = !state.expanded && coarse.matches
    if (cooperative !== map.cooperativeGestures.isEnabled()) {
      if (cooperative) map.cooperativeGestures.enable()
      else map.cooperativeGestures.disable()
    }
  }
  function sendCamera() {
    if (phase === 'closed' || framing === 'pending-fit') return
    api.camera({ center: map.getCenter().wrap().toArray(), zoom: map.getZoom(), framing })
  }

  map.on('style.load', () => {
    try { installRoute(map, state) }
    catch { fatal('MapLibre could not initialize its geographic route layer.') }
  })
  map.on('sourcedata', event => {
    if (phase === 'closed' || !('style' in event) || event.style !== map.style) return
    if (event.sourceId !== routeSource) {
      if (!tileReady && event.tile?.state === 'loaded' && Object.hasOwn(baseStyle.sources, event.sourceId)) {
        tileReady = true
        report()
      }
      return
    }
    if (phase !== 'worker' || event.sourceDataType !== 'content') return
    phase = 'frame'
    map.once('render', () => {
      if (phase !== 'frame') return
      phase = 'ready'
      report()
    })
  })
  map.on('error', event => {
    if (phase === 'closed' || ('name' in event.error && event.error.name === 'AbortError')) return
    if ('style' in event && event.style !== map.style) return
    const id = 'sourceId' in event ? event.sourceId :
      /^Source layer "[^"]+" does not exist on source "([^"]+)" as specified by style layer "/u.exec(event.error.message)?.[1]
    if (id === routeSource) return fatal('MapLibre could not process the route geometry in its worker.')
    if (typeof id !== 'string') return fatal('The interactive map renderer could not continue.')
    if (!Object.hasOwn(baseStyle.sources, id)) return
    provider = provider === 'vector' ? 'raster' : 'unavailable'
    changeStyle()
  })
  map.on('webglcontextlost', () => fatal('The map lost its WebGL rendering context.'))
  map.on('dragstart', event => {
    if (!event.originalEvent) return
    framing = 'manual'
    sendCamera()
  })
  map.on('moveend', sendCamera)
  map.on('resize', () => { if (framing === 'pending-fit') fit() })
  window.addEventListener('pagehide', dispose, { once: true, signal: events.signal })
  coarse.addEventListener('change', gestures, { signal: events.signal })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && state.expanded) {
      event.preventDefault()
      if (!event.repeat) api.collapse()
    } else if (event.key === 'Home' && event.target === map.getCanvas()) {
      event.preventDefault()
      fit()
    }
  }, { signal: events.signal })

  document.documentElement.dataset.theme = state.dark ? 'dark' : 'light'
  syncPins(map, pins, state, api)
  if (camera) sendCamera()
  else fit()
  return (next: ViewerState) => {
    if (phase === 'closed') return
    const before = state
    state = next
    const sourceChanged = before.basemap.kind !== next.basemap.kind || maxZoom(before.basemap) !== maxZoom(next.basemap)
    if (sourceChanged) {
      provider = next.basemap.kind === 'none' ? 'offline' : next.basemap.kind
      map.setMaxZoom(maxZoom(next.basemap))
    }
    if (before.dark !== next.dark) document.documentElement.dataset.theme = next.dark ? 'dark' : 'light'
    if (sourceChanged || before.dark !== next.dark) changeStyle()
    else if (!sameLine(before.line, next.line)) {
      const source = map.getSource<GeoJSONSource>(routeSource)
      if (source) void source.setData(routeData(next.line))
    }
    if (before.expanded !== next.expanded) gestures()
    syncPins(map, pins, state, api)
    if (before.fitRequest !== next.fitRequest || (framing !== 'manual' && (
      before.places.length !== next.places.length ||
      next.places.some((p, i) => p.lng !== before.places[i].lng || p.lat !== before.places[i].lat)
    ))) fit()
  }
}

startPage(viewer)
