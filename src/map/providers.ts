import { Buffer } from 'buffer'
import { validCoordinate, type Basemap, type MapMarkerData, type MapRouteSource, type MapTileSource, type Position } from './model'

const openFreeMap = 'https://tiles.openfreemap.org'
const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services'
const osrm = 'https://router.project-osrm.org'
const routeOptions = '?overview=full&geometries=geojson&steps=false'
const tileKey = /^nsh-map:\/\/(vector|esri-light|esri-dark|custom)\/(0|[1-9]\d?)\/(0|[1-9]\d{0,7})\/(0|[1-9]\d{0,7})$/
const glyphKey = /^nsh-map:\/\/glyph\/Noto%20Sans%20Regular\/(0|[1-9]\d{0,6})-([1-9]\d{0,6})\.pbf$/
const releaseTile = /^https:\/\/tiles\.openfreemap\.org\/planet\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,63})\/\{z\}\/\{x\}\/\{y\}\.pbf$/
const vectorKey = 'nsh-map://vector/{z}/{x}/{y}'

type Provider = Exclude<Basemap, { kind: 'custom' }> | { kind: 'custom'; template: string; maxZoom: number }
type Planet = { release: string; minzoom: number; maxzoom: number; bounds?: [number, number, number, number] }
type Resource = 'metadata' | 'route' | 'vector' | 'glyph' | 'raster'
const byteLimit: Record<Resource, number> = { metadata: 256 * 1024, route: 4 * 1024 * 1024, vector: 4 * 1024 * 1024, glyph: 1024 * 1024, raster: 4 * 1024 * 1024 }

function httpsEndpoint(value: string) {
  if (typeof value !== 'string' || value.length > 4096 || /[\\#\u0000-\u0020\u007f]/.test(value)) return undefined
  const authority = /^https:\/\/([^/?#]+)/i.exec(value)?.[1]
  if (!authority || /[@%{}]/.test(authority)) return undefined
  const url = URL.parse(value)
  return url?.protocol === 'https:' && !url.username && !url.password ? url : undefined
}

function expand(template: string, z: string, x: string, y: string) {
  return template.replaceAll('{z}', z).replaceAll('{x}', x).replaceAll('{y}', y)
}

function providerOf(tiles: MapTileSource | undefined, offline: boolean): Provider {
  if (offline) return { kind: 'none' }
  if (tiles === undefined) return { kind: 'vector' }
  if (typeof tiles?.attribution !== 'string' || !tiles.attribution.trim()) return { kind: 'none' }
  const template = tiles.urlTemplate
  const endpoint = httpsEndpoint(template)
  if (!endpoint || /[{}]/.test(expand(template, '0', '0', '0'))) return { kind: 'none' }
  for (const key of ['{z}', '{x}', '{y}']) {
    if (new URL(template.replaceAll(key, '0')).href === endpoint.href) return { kind: 'none' }
  }
  const zoom = tiles.maxZoom === undefined ? 19 : tiles.maxZoom
  if (!Number.isFinite(zoom)) return { kind: 'none' }
  return { kind: 'custom', template, maxZoom: Math.max(0, Math.min(19, Math.floor(zoom))) }
}

export function selectBasemap(tiles: MapTileSource | undefined, offline: boolean): Basemap {
  const source = providerOf(tiles, offline)
  return source.kind === 'custom' ? { kind: 'custom', maxZoom: source.maxZoom } : source
}

function accepts(resource: Resource, mime: string) {
  switch (resource) {
    case 'metadata':
    case 'route': return mime === 'application/json' || mime === 'application/geo+json'
    case 'vector':
    case 'glyph': return mime === 'application/vnd.mapbox-vector-tile' || mime === 'application/x-protobuf' || mime === 'application/protobuf' || mime === 'application/octet-stream'
    case 'raster': return /^(?:image\/(?:png|jpeg|webp|avif|gif)|application\/octet-stream)$/.test(mime)
  }
}

async function fetchBytes(url: string, resource: Resource, signal: AbortSignal): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]), redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (resource === 'vector' && response.status === 204 && !response.redirected) return Buffer.alloc(0)
  const body = response.body
  const limit = byteLimit[resource]
  const mime = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() ?? ''
  if (!response.ok || response.redirected || !body || !accepts(resource, mime) || Number(response.headers.get('content-length')) > limit) {
    await body?.cancel()
    throw new Error('Map provider returned an unsupported response')
  }
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  try {
    while (true) {
      const next = await reader.read()
      if (next.done) break
      length += next.value.byteLength
      if (length > limit) {
        await reader.cancel()
        throw new Error('Map provider response exceeded its byte limit')
      }
      if (next.value.byteLength) chunks.push(next.value)
    }
  } finally {
    reader.releaseLock()
  }
  if (chunks.length !== 1) return Buffer.concat(chunks, length)
  const [chunk] = chunks
  return Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength)
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function zoom(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 22
}

function planetFrom(value: unknown): Planet {
  if (!record(value) || !Array.isArray(value.tiles) || !zoom(value.minzoom) || !zoom(value.maxzoom) || value.minzoom > value.maxzoom) throw new Error('Invalid OpenFreeMap metadata')
  const release = typeof value.tiles[0] === 'string' ? releaseTile.exec(value.tiles[0])?.[1] : undefined
  if (!release) throw new Error('Unrecognized OpenFreeMap tile source')
  const planet: Planet = { release, minzoom: value.minzoom, maxzoom: value.maxzoom }
  if (Array.isArray(value.bounds) && value.bounds.length === 4) {
    const [west, south, east, north] = value.bounds
    if (validCoordinate(south, west) && validCoordinate(north, east) && west < east && south < north) planet.bounds = [west, south, east, north]
  }
  return planet
}

function isRaster(data: Buffer) {
  const header = data.toString('hex', 0, 12)
  return header.startsWith('89504e470d0a1a0a') || header.startsWith('ffd8ff') || header.startsWith('474946383761') || header.startsWith('474946383961') ||
    (header.startsWith('52494646') && header.endsWith('57454250')) || header.slice(8) === '6674797061766966' || header.slice(8) === '6674797061766973'
}

async function binary(url: string, resource: 'vector' | 'glyph' | 'raster', signal: AbortSignal) {
  const data = await fetchBytes(url, resource, signal)
  const valid = resource === 'raster' ? isRaster(data) : resource === 'glyph' ? data[0] === 0x0a : !data.length || data[0] === 0x1a
  if (!valid) throw new Error('Invalid map resource format')
  return data.toString('base64')
}

export function createMapResources(tiles: MapTileSource | undefined, offline: boolean): (url: string, signal: AbortSignal) => Promise<string> {
  const source = providerOf(tiles, offline)
  let planet: Planet | undefined
  return async (url, signal) => {
    if (source.kind === 'none' || typeof url !== 'string' || url.length > 128) throw new Error('Map resource is not available')
    if (source.kind === 'vector') {
      if (url === 'nsh-map://planet') {
        const metadata = await fetchBytes(`${openFreeMap}/planet`, 'metadata', signal)
        planet = planetFrom(JSON.parse(metadata.toString('utf8')))
        return Buffer.from(JSON.stringify({ tilejson: '3.0.0', tiles: [vectorKey], minzoom: planet.minzoom, maxzoom: planet.maxzoom, bounds: planet.bounds })).toString('base64')
      }
      const glyph = glyphKey.exec(url)
      if (glyph) {
        const begin = Number(glyph[1]), end = Number(glyph[2])
        if (begin % 256 === 0 && end === begin + 255 && end <= 0x10ffff) return binary(`${openFreeMap}/fonts/Noto%20Sans%20Regular/${begin}-${end}.pbf`, 'glyph', signal)
      }
    }
    const tile = tileKey.exec(url)
    if (tile) {
      const [, kind, z, x, y] = tile
      const level = Number(z)
      const max = source.kind === 'custom' ? source.maxZoom : kind === 'vector' ? planet?.maxzoom : 19
      if (max !== undefined && level <= max && Number(x) < 2 ** level && Number(y) < 2 ** level) {
        if (source.kind === 'custom' && kind === 'custom') return binary(expand(source.template, z, x, y), 'raster', signal)
        if (source.kind === 'vector') {
          if (kind === 'vector' && planet && level >= planet.minzoom) return binary(`${openFreeMap}/planet/${planet.release}/${z}/${x}/${y}.pbf`, 'vector', signal)
          if (kind === 'esri-light' || kind === 'esri-dark') {
            const service = kind === 'esri-light' ? 'World_Street_Map' : 'Canvas/World_Dark_Gray_Base'
            return binary(`${esri}/${service}/MapServer/tile/${z}/${y}/${x}`, 'raster', signal)
          }
        }
      }
    }
    throw new Error('Unrecognized map resource')
  }
}

export function drivingRequest(source: MapRouteSource | undefined, places: readonly MapMarkerData[]): string | undefined {
  if (places.length < 2 || places.length > 25 || (source !== undefined && (typeof source?.attribution !== 'string' || !source.attribution.trim()))) return undefined
  const base = httpsEndpoint(source === undefined ? osrm : source.baseUrl)
  if (!base || base.href.includes('?') || !places.every(p => validCoordinate(p.lat, p.lng))) return undefined
  return `${base.href.replace(/\/+$/, '')}/route/v1/driving/${places.map(p => `${p.lng},${p.lat}`).join(';')}${routeOptions}`
}

function geometryFrom(data: unknown): Position[] | undefined {
  if (!record(data) || data.code !== 'Ok' || !Array.isArray(data.routes)) return undefined
  const first: unknown = data.routes[0]
  if (!record(first) || !record(first.geometry) || first.geometry.type !== 'LineString') return undefined
  const points = first.geometry.coordinates
  if (!Array.isArray(points) || points.length < 2 || points.length > 65536) return undefined
  const line: Position[] = []
  for (const point of points) {
    if (!Array.isArray(point) || (point.length !== 2 && point.length !== 3)) return undefined
    if (point.length === 3 && !Number.isFinite(point[2])) return undefined
    const [lng, lat] = point
    if (typeof lat !== 'number' || typeof lng !== 'number' || !validCoordinate(lat, lng)) return undefined
    line.push([lng, lat])
  }
  return line
}

export async function loadDrivingRoute(url: string, signal: AbortSignal): Promise<Position[] | undefined> {
  const endpoint = httpsEndpoint(url)
  if (!endpoint || endpoint.search !== routeOptions || !/\/route\/v1\/driving\/[\d.,;e+-]+$/.test(endpoint.pathname)) return undefined
  try {
    return geometryFrom(JSON.parse((await fetchBytes(endpoint.href, 'route', signal)).toString('utf8')))
  } catch {
    return undefined
  }
}
