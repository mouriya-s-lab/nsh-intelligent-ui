import type { Point, Size } from 'nsh'

export type MapMarkerData = {
  label: string
  lat: number
  lng: number
  category?: string
  icon?: string
}

export type Place = MapMarkerData & Point & { ordinal: number }
export type Camera = Point & { zoom: number }
export type Frame = Size & { left: number; top: number; span: number }
export type GeoBounds = { west: number; east: number; north: number; south: number }

export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
export const wrap = (n: number, period: number) => n - period * Math.floor(n / period)
export const near = (x: number, center: number) => x + Math.round(center - x)

const polarLimit = Math.atan(Math.sinh(Math.PI)) * 180 / Math.PI

export function validCoordinate(lat: number, lng: number) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
}

export function northing(lat: number) {
  const rad = clamp(lat, -polarLimit, polarLimit) * Math.PI / 180
  return clamp((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2, 0, 1)
}

export function latitude(y: number) {
  return Math.atan(Math.sinh(Math.PI * (1 - 2 * clamp(y, 0, 1)))) * 180 / Math.PI
}

export function project(lat: number, lng: number): Point {
  return { x: (lng + 180) / 360, y: northing(lat) }
}

export function placesOf(markers: readonly MapMarkerData[]) {
  const places: Place[] = []
  markers.forEach((marker, index) => {
    if (!marker.label.trim() || !validCoordinate(marker.lat, marker.lng)) return
    places.push({ ...marker, ...project(marker.lat, marker.lng), category: marker.category?.trim() || undefined, ordinal: index + 1 })
  })
  return places
}

export function boundsOf(points: readonly Point[]): GeoBounds | null {
  if (points.length === 0) return null
  const xs = points.map(p => p.x).sort((a, b) => a - b)
  let gap = xs[0] + 1 - xs[xs.length - 1]
  let west = xs[0]
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] - xs[i - 1] > gap) {
      gap = xs[i] - xs[i - 1]
      west = xs[i]
    }
  }
  let north = points[0].y
  let south = north
  for (const p of points) {
    north = Math.min(north, p.y)
    south = Math.max(south, p.y)
  }
  return { west, east: west + 1 - gap, north, south }
}

export function minimumZoom(size: Size) {
  const width = size.width - Math.min(144, size.width * 0.42)
  const height = size.height - Math.min(106, size.height * 0.45)
  return Math.min(0, Math.log2(Math.max(1, Math.min(width, height)) / 256))
}

export function fit(bounds: GeoBounds | null, size: Size, maxZoom: number): Camera {
  if (!bounds) return { ...project(20, 0), zoom: clamp(Math.log2(Math.max(1, Math.min(size.width, size.height * 1.6)) / 256), 0, 2) }
  const { west, east, north, south } = bounds
  const width = Math.max(1, size.width - Math.min(144, size.width * 0.42))
  const height = Math.max(1, size.height - Math.min(106, size.height * 0.45))
  const span = Math.min(width / (east - west || Number.EPSILON), height / (south - north || Number.EPSILON))
  return { x: wrap((west + east) / 2, 1), y: (north + south) / 2, zoom: Math.min(Math.log2(span / 256), 14, maxZoom) }
}

export function frameOf(camera: Camera, size: Size): Frame {
  const span = 256 * 2 ** camera.zoom
  return { ...size, span, left: camera.x * span - size.width / 2, top: camera.y * span - size.height / 2 }
}

export function locate(point: Point, frame: Frame): Point {
  return { x: near(point.x, (frame.left + frame.width / 2) / frame.span) * frame.span - frame.left, y: point.y * frame.span - frame.top }
}

export function move(camera: Camera, size: Size, from: Point, to: Point, zoom: number): Camera {
  const oldSpan = 256 * 2 ** camera.zoom
  const newSpan = 256 * 2 ** zoom
  return {
    x: wrap(camera.x + (from.x - size.width / 2) / oldSpan - (to.x - size.width / 2) / newSpan, 1),
    y: clamp(camera.y + (from.y - size.height / 2) / oldSpan - (to.y - size.height / 2) / newSpan, 0, 1),
    zoom,
  }
}

export function pinIcon(icon?: string) {
  return icon?.trim().match(/^\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}|[\u{E0020}-\u{E007F}])*/u)?.[0]
}
