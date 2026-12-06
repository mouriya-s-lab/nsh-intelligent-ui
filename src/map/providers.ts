import type { Point } from 'nsh'
import { clamp, project, validCoordinate, wrap, type Frame, type MapMarkerData } from './geography'

export type MapTileSource = { urlTemplate: string; attribution: string; maxZoom?: number }
export type MapRouteSource = { baseUrl: string; attribution: string }

function httpsUrl(value: string) {
  const url = URL.parse(value)
  return url?.protocol === 'https:' && !url.username && !url.password ? url : undefined
}

export function tileTemplate(source?: MapTileSource) {
  if (!source?.attribution.trim()) return undefined
  const s = source.urlTemplate
  if (!s.includes('{z}') || !s.includes('{x}') || !s.includes('{y}')) return undefined
  const host = s.indexOf('/', s.indexOf('://') + 3)
  if (host === -1 || s.slice(0, host).includes('{') || !httpsUrl(s)) return undefined
  return s
}

export function tileZoom(source?: MapTileSource) {
  const z = source?.maxZoom
  return z !== undefined && Number.isFinite(z) ? clamp(Math.floor(z), 0, 19) : 19
}

type TileRange = { z: number; x1: number; y1: number; x2: number; y2: number }
export type Tile = { url: string; x: number; y: number; z: number; key: string }

export function tileRange(f: Frame, zoom: number): TileRange | undefined {
  if (!f.width || !f.height) return undefined
  const z = Math.max(0, Math.floor(zoom))
  const count = 2 ** z
  const side = f.span / count
  return {
    z, x1: Math.floor(f.left / side), x2: Math.ceil((f.left + f.width) / side) - 1,
    y1: Math.max(0, Math.floor(f.top / side)), y2: Math.min(count - 1, Math.ceil((f.top + f.height) / side) - 1),
  }
}

export function sameTiles(a?: TileRange, b?: TileRange) {
  return a === b || !!a && !!b && a.z === b.z && a.x1 === b.x1 && a.x2 === b.x2 && a.y1 === b.y1 && a.y2 === b.y2
}

export function tilesFor(template: string | undefined, range?: TileRange) {
  const tiles: Tile[] = []
  if (!template || !range) return tiles
  const { z, x1, y1, x2, y2 } = range
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      const url = template.replaceAll('{z}', String(z)).replaceAll('{x}', String(wrap(x, 2 ** z))).replaceAll('{y}', String(y))
      tiles.push({ x, y, z, url, key: `${x}:${url}` })
    }
  }
  return tiles
}

export function drivingRequest(source: MapRouteSource | undefined, places: readonly MapMarkerData[]) {
  if (!source?.attribution.trim() || places.length < 2 || places.length > 25) return undefined
  const base = httpsUrl(source.baseUrl)
  if (!base || base.search || base.hash) return undefined
  const path = places.map(p => `${p.lng},${p.lat}`).join(';')
  return `${base.href.replace(/\/+$/, '')}/route/v1/driving/${path}?overview=full&geometries=geojson&steps=false`
}

function geometryFrom(data: unknown): Point[] | undefined {
  if (!data || typeof data !== 'object' || !('code' in data) || data.code !== 'Ok' || !('routes' in data) || !Array.isArray(data.routes)) return undefined
  const first: unknown = data.routes[0]
  if (!first || typeof first !== 'object' || !('geometry' in first)) return undefined
  const geometry = first.geometry
  if (!geometry || typeof geometry !== 'object' || !('type' in geometry) || geometry.type !== 'LineString' || !('coordinates' in geometry)) return undefined
  const pairs = geometry.coordinates
  if (!Array.isArray(pairs) || pairs.length < 2) return undefined
  const result: Point[] = []
  for (const pair of pairs) {
    if (!Array.isArray(pair)) return undefined
    const [lng, lat] = pair
    if (typeof lng !== 'number' || typeof lat !== 'number' || !validCoordinate(lat, lng)) return undefined
    result.push(project(lat, lng))
  }
  return result
}

export async function loadDrivingRoute(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]), credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
  })
  return response.ok ? geometryFrom(await response.json()) : undefined
}
