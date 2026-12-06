export type MapMarkerData = {
  label: string
  lat: number
  lng: number
  category?: string
  icon?: string
}

export type Place = MapMarkerData & { ordinal: number }
export type MapTileSource = { urlTemplate: string; attribution: string; maxZoom?: number }
export type MapRouteSource = { baseUrl: string; attribution: string }
export type Position = [lng: number, lat: number]
export type Camera = { center: Position; zoom: number; framing: 'fit' | 'manual' }
export type Basemap = { kind: 'vector' } | { kind: 'custom'; maxZoom: number } | { kind: 'none' }
const basemapStatuses = ['loading', 'vector', 'raster', 'custom', 'unavailable', 'offline'] as const
export type BasemapStatus = typeof basemapStatuses[number]
export type Line = { kind: 'none' } | { kind: 'street' | 'direct'; points: readonly Position[] }

export type ViewerState = {
  places: readonly Place[]
  selected?: string
  dark: boolean
  expanded: boolean
  basemap: Basemap
  line: Line
  fitRequest: number
}

export type HostMessage =
  | { kind: 'init'; session: string; state: ViewerState; camera?: Camera }
  | { kind: 'state'; session: string; state: ViewerState }
  | { kind: 'data'; session: string; id: number; bytes: string }
  | { kind: 'error'; session: string; id: number }

export type PageMessage =
  | { kind: 'hello' }
  | { kind: 'select'; session: string; label: string }
  | { kind: 'camera'; session: string; camera: Camera }
  | { kind: 'status'; session: string; status: BasemapStatus }
  | { kind: 'fatal'; session: string; reason: string }
  | { kind: 'resource'; session: string; id: number; url: string }
  | { kind: 'cancel'; session: string; id: number }
  | { kind: 'collapse'; session: string }

export function validCoordinate(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
}

export function pinIcon(icon?: string): string | undefined {
  return icon?.trim().match(/^\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}|[\u{E0020}-\u{E007F}])*/u)?.[0]
}

export function placesOf(markers?: readonly MapMarkerData[]): Place[] {
  const places: Place[] = []
  markers?.forEach(({ label, lat, lng, category, icon }, index) => {
    if (label.trim() && validCoordinate(lat, lng)) {
      places.push({ label, lat, lng, category: category?.trim() || undefined, icon: pinIcon(icon), ordinal: index + 1 })
    }
  })
  return places
}

function positiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function position(value: unknown): value is Position {
  return Array.isArray(value) && value.length === 2 && validCoordinate(value[1], value[0])
}

function cameraOf(value: unknown): Camera | undefined {
  if (!value || typeof value !== 'object' || !('center' in value) || !position(value.center)) return
  if (!('zoom' in value) || typeof value.zoom !== 'number' || !Number.isFinite(value.zoom)) return
  if (!('framing' in value) || (value.framing !== 'fit' && value.framing !== 'manual')) return
  return { center: value.center, zoom: value.zoom, framing: value.framing }
}

const tileResource = /^nsh-map:\/\/(?:vector|esri-light|esri-dark|custom)\/\d{1,2}\/\d{1,10}\/\d{1,10}$/u
const glyphResource = /^nsh-map:\/\/glyph\/(?:Noto Sans Regular|Noto%20Sans%20Regular)\/\d{1,7}-\d{1,7}\.pbf$/u

function resourceUrl(value: unknown): value is string {
  return typeof value === 'string' && (value === 'nsh-map://planet' || tileResource.test(value) || glyphResource.test(value))
}

export function parsePageMessage(raw: string): PageMessage | undefined {
  let value: unknown
  try { value = JSON.parse(raw) } catch { return }
  if (!value || typeof value !== 'object' || !('kind' in value)) return
  const { kind } = value
  if (kind === 'hello') return { kind }
  if (!('session' in value) || typeof value.session !== 'string' || !value.session) return
  const { session } = value
  switch (kind) {
    case 'select':
      if ('label' in value && typeof value.label === 'string') return { kind, session, label: value.label }
      return
    case 'camera': {
      const camera = 'camera' in value ? cameraOf(value.camera) : undefined
      if (camera) return { kind, session, camera }
      return
    }
    case 'status': {
      if (!('status' in value)) return
      const status = basemapStatuses.find(candidate => candidate === value.status)
      if (status) return { kind, session, status }
      return
    }
    case 'fatal':
      if ('reason' in value && typeof value.reason === 'string') return { kind, session, reason: value.reason }
      return
    case 'resource':
      if ('id' in value && positiveInteger(value.id) && 'url' in value && resourceUrl(value.url)) {
        return { kind, session, id: value.id, url: value.url }
      }
      return
    case 'cancel':
      if ('id' in value && positiveInteger(value.id)) return { kind, session, id: value.id }
      return
    case 'collapse':
      return { kind, session }
  }
}
