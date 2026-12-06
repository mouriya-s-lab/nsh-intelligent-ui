import { Path2D, colorScheme, token, type CanvasRenderingContext2D, type Point } from 'nsh'
import { latitude, near, northing, wrap, type Frame } from './geography'
import { landPathData } from './land'

let land: Path2D | undefined

function gridInterval(degrees: number) {
  if (degrees >= 10) return degrees <= 15 ? 15 : degrees <= 30 ? 30 : degrees <= 60 ? 60 : 90
  const unit = 10 ** Math.floor(Math.log10(degrees))
  const factor = degrees / unit
  return unit * (factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 5 ? 5 : 10)
}

function coordinateLabel(value: number, step: number, axis: 'lat' | 'lng') {
  const sign = axis === 'lat' ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E')
  const digits = Math.max(0, -Math.floor(Math.log10(step)))
  return `${Math.abs(value).toFixed(digits)}°${Math.abs(value) < step / 2 ? '' : sign}`
}

export const showsLand = (f: Frame) => f.span <= 256 * 2 ** 6

export function drawAtlas(ctx: CanvasRenderingContext2D, f: Frame) {
  const dark = colorScheme() === 'dark'
  const coast = showsLand(f)
  ctx.fillStyle = coast ? (dark ? '#1b313b' : '#d6e8ee') : token('muted')
  ctx.fillRect(0, 0, f.width, f.height)
  if (coast) {
    land ??= new Path2D(landPathData)
    ctx.fillStyle = dark ? '#333e36' : '#ecece1'
    const last = Math.floor((f.left + f.width) / f.span)
    for (let world = Math.floor(f.left / f.span); world <= last; world++) {
      ctx.save()
      ctx.translate(world * f.span - f.left, -f.top)
      ctx.scale(f.span / 720, f.span / 720)
      ctx.fill(land, 'evenodd')
      ctx.restore()
    }
  }
  const west = f.left / f.span * 360 - 180
  const east = (f.left + f.width) / f.span * 360 - 180
  const north = latitude(f.top / f.span)
  const south = latitude((f.top + f.height) / f.span)
  const dx = gridInterval(360 * 94 / f.span)
  const dy = gridInterval(360 * 72 / f.span * Math.cos(latitude((f.top + f.height / 2) / f.span) * Math.PI / 180))
  ctx.fillStyle = token('muted-foreground')
  ctx.strokeStyle = dark ? '#ffffff24' : '#173a4824'
  ctx.lineWidth = 1
  ctx.font = '10px sans-serif'
  ctx.textBaseline = 'top'
  ctx.beginPath()
  for (let i = Math.ceil(west / dx); i <= Math.floor(east / dx); i++) {
    const lon = i * dx
    const x = (lon + 180) / 360 * f.span - f.left
    ctx.moveTo(x, 0)
    ctx.lineTo(x, f.height)
    if (x > 45 && x < f.width - 42) ctx.fillText(coordinateLabel(wrap(lon + 180, 360) - 180, dx, 'lng'), x + 3, 4)
  }
  for (let i = Math.ceil(south / dy); i <= Math.floor(north / dy); i++) {
    const lat = i * dy
    const y = northing(lat) * f.span - f.top
    ctx.moveTo(0, y)
    ctx.lineTo(f.width, y)
    if (y > 15 && y < f.height - 12) ctx.fillText(coordinateLabel(lat, dy, 'lat'), 4, y + 2)
  }
  ctx.stroke()
}

type Trace = { path: Path2D; origin: Point; west: number; east: number }

export function traceRoute(points: readonly Point[]): Trace | undefined {
  if (points.length < 2) return undefined
  const origin = points[0]
  const path = new Path2D()
  path.moveTo(0, 0)
  let x = origin.x
  let west = x
  let east = x
  for (let i = 1; i < points.length; i++) {
    x = near(points[i].x, x)
    west = Math.min(west, x)
    east = Math.max(east, x)
    path.lineTo(x - origin.x, points[i].y - origin.y)
  }
  return { path, origin, west, east }
}

export function drawRoute(ctx: CanvasRenderingContext2D, f: Frame, trace: Trace | undefined, street: boolean) {
  if (!trace) return
  const first = Math.ceil(f.left / f.span - trace.east - 3 / f.span)
  const last = Math.floor((f.left + f.width) / f.span - trace.west + 3 / f.span)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let shift = first; shift <= last; shift++) {
    ctx.save()
    ctx.translate((trace.origin.x + shift) * f.span - f.left, trace.origin.y * f.span - f.top)
    ctx.scale(f.span, f.span)
    if (!street) ctx.setLineDash([6 / f.span, 6 / f.span])
    ctx.strokeStyle = token('background')
    ctx.lineWidth = 5.5 / f.span
    ctx.stroke(trace.path)
    ctx.strokeStyle = token('foreground')
    ctx.lineWidth = 3 / f.span
    ctx.stroke(trace.path)
    ctx.restore()
  }
}
