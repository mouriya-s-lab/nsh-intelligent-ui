import { Path2D } from "nsh";

export type ViewBox = readonly [number, number, number, number];
export type Matrix = readonly [number, number, number, number, number, number];

export const unitBox: ViewBox = [0, 0, 100, 100];

const geometryLimit = 20_000;
const scalar = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function numbers(source: string): number[] | undefined {
  const parts = source.trim().split(/\s*,\s*|\s+/);
  const result: number[] = [];
  for (const part of parts) {
    if (!scalar.test(part)) return undefined;
    const value = Number(part);
    if (!Number.isFinite(value)) return undefined;
    result.push(value);
  }
  return result;
}

export function viewBox(source: string): ViewBox {
  if (!source || source.length >= geometryLimit || /[^\d\s,.\-]/.test(source)) return unitBox;
  const n = numbers(source);
  return n?.length === 4 ? [n[0], n[1], n[2], n[3]] : unitBox;
}

function operation(name: string, values: number[]): Matrix | undefined {
  const [a, b, c, d, e, f] = values;
  switch (name) {
    case "translate":
      if (values.length === 1 || values.length === 2) return [1, 0, 0, 1, a, b ?? 0];
      break;
    case "scale":
      if (values.length === 1 || values.length === 2) return [a, 0, 0, b ?? a, 0, 0];
      break;
    case "skewX":
      if (values.length === 1) return [1, 0, Math.tan(a * Math.PI / 180), 1, 0, 0];
      break;
    case "skewY":
      if (values.length === 1) return [1, Math.tan(a * Math.PI / 180), 0, 1, 0, 0];
      break;
    case "rotate": {
      if (values.length !== 1 && values.length !== 3) break;
      const angle = a * Math.PI / 180;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const x = b ?? 0, y = c ?? 0;
      return [cos, sin, -sin, cos, x * (1 - cos) + y * sin, y * (1 - cos) - x * sin];
    }
    case "matrix":
      if (values.length === 6) return [a, b, c, d, e, f];
      break;
  }
  return undefined;
}

function multiply([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix {
  return [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
}

export function transform(source?: string): Matrix | undefined {
  if (!source || source.length > 500) return undefined;
  const call = /\s*([a-zA-Z]+)\(([^()]*)\)\s*/y;
  let result: Matrix | undefined;
  while (call.lastIndex < source.length) {
    const match = call.exec(source);
    if (!match) return undefined;
    const args = numbers(match[2]);
    if (!args) return undefined;
    const matrix = operation(match[1], args);
    if (!matrix) return undefined;
    result = result ? multiply(result, matrix) : matrix;
  }
  return result?.every(Number.isFinite) ? result : undefined;
}

function arity(command: string): number | undefined {
  switch (command) {
    case "Z": case "z": return 0;
    case "H": case "h": case "V": case "v": return 1;
    case "M": case "m": case "L": case "l": case "T": case "t": return 2;
    case "Q": case "q": case "S": case "s": return 4;
    case "C": case "c": return 6;
    case "A": case "a": return 7;
  }
  return undefined;
}

export function svgPath(source: string): Path2D | undefined {
  if (!source || source.length >= geometryLimit || source.trimEnd().endsWith(".")) return undefined;
  const number = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
  let slots = 0, count = 0, started = false, comma = false;
  for (let i = 0; i < source.length;) {
    const c = source[i++];
    if (/\s/.test(c)) continue;
    const next = arity(c);
    if (next !== undefined) {
      if (!started && c !== "M" && c !== "m") return undefined;
      if (comma || (slots && (!count || count % slots))) return undefined;
      started = true;
      slots = next;
      count = 0;
      continue;
    }
    if (!slots) return undefined;
    if (c === ",") {
      if (!count || comma) return undefined;
      comma = true;
      continue;
    }
    comma = false;
    const slot = count++ % slots;
    if (slots === 7 && (slot === 3 || slot === 4)) {
      if (c !== "0" && c !== "1") return undefined;
    } else {
      number.lastIndex = i - 1;
      const match = number.exec(source);
      if (!match || !Number.isFinite(Number(match[0]))) return undefined;
      i = number.lastIndex;
    }
  }
  if (!started || comma || (slots && (!count || count % slots))) return undefined;
  return new Path2D(source);
}

export function polygonPath(source: string, closed: boolean): Path2D | undefined {
  if (!source || source.length >= geometryLimit) return undefined;
  const xy = numbers(source);
  if (!xy || xy.length < 2 || xy.length % 2) return undefined;
  const path = new Path2D();
  path.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) path.lineTo(xy[i], xy[i + 1]);
  if (closed) path.closePath();
  return path;
}
