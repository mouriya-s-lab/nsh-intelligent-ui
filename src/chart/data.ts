export type ChartRow = Readonly<Record<string, string | number>>;
export type CartesianType = "bar" | "line" | "area";
export type ChartType = CartesianType | "scatter" | "pie" | "donut";

export function categoryKey(first: ChartRow | undefined, requested?: string): string {
  if (requested || !first) return requested ?? "";
  const keys = Object.keys(first);
  return keys.find(key => typeof first[key] === "string") ?? keys[0] ?? "";
}

export function seriesKeys(first: ChartRow | undefined, category: string, requested?: readonly string[]): readonly string[] {
  if (requested?.length) return requested;
  return first ? Object.keys(first).filter(key => key !== category && typeof first[key] === "number") : [];
}

export interface LegendKey {
  key: string;
  slot: number;
}

type Field = `${"value" | "negative" | "positive" | "start" | "end"}${number}`;

export interface Column extends LegendKey {
  value: Field;
  negative: Field;
  positive: Field;
  start: Field;
  end: Field;
}

export function columns(keys: readonly string[], category: string): Column[] {
  return Array.from(new Set(keys.filter(key => key !== category)), (key, slot) => ({
    key, slot, value: `value${slot}`, negative: `negative${slot}`, positive: `positive${slot}`,
    start: `start${slot}`, end: `end${slot}`,
  }));
}

export interface Axis {
  domain: [number, number];
  ticks: number[];
}

function axis(min: number, max: number, centerConstant = false): Axis {
  if (min > max) return axis(0, 100);
  if (min === max) {
    const pad = Math.abs(min) * 0.05 || 1;
    if (centerConstant) min -= pad;
    max += pad;
  }
  const target = (max - min) / 5;
  const exponent = Math.floor(Math.log10(target));
  const power = 10 ** exponent;
  if (!(power > 0 && Number.isFinite(target))) return { domain: [min, max], ticks: [min, max] };
  const factor = target / power;
  const multiple = factor >= Math.sqrt(50) ? 10 : factor >= Math.sqrt(10) ? 5 : factor >= Math.sqrt(2) ? 2 : 1;
  const fractional = exponent < 0;
  const unit = fractional ? 10 ** -exponent / multiple : power * multiple;
  const first = Math.floor(fractional ? min * unit : min / unit);
  const last = Math.ceil(fractional ? max * unit : max / unit);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first >= last) return { domain: [min, max], ticks: [min, max] };
  const tick = (i: number) => fractional ? i / unit : i * unit;
  const domain: [number, number] = [Math.min(min, tick(first)), Math.max(max, tick(last))];
  return { domain, ticks: Array.from({ length: last - first + 1 }, (_, i) => tick(first + i)) };
}

export interface CategoryRow {
  label: string;
  floor: number;
  [field: Field]: number;
}

interface BarLayer {
  slot: number;
  field: Field;
}

export function categoryData(data: readonly ChartRow[], category: string, series: readonly Column[], kind: CartesianType, stacking: "bar" | "area" | undefined) {
  let min = 0;
  let max = 0;
  const positive = new Set<Column>();
  const negative = new Set<Column>();
  const rows = data.map(source => {
    const row: CategoryRow = { label: String(source[category] ?? ""), floor: 0 };
    let top = 0;
    for (const column of series) {
      const cell = source[column.key];
      const value = typeof cell === "number" && Number.isFinite(cell) ? cell : 0;
      row[column.value] = value;
      if (stacking === "bar") {
        if (value < 0) {
          row[column.negative] = -value;
          row.floor += value;
          negative.add(column);
        } else if (value > 0) {
          row[column.positive] = value;
          top += value;
          positive.add(column);
        }
      } else if (stacking === "area") {
        row[column.start] = top;
        top += value;
        row[column.end] = top;
        min = Math.min(min, top);
        max = Math.max(max, top);
      } else {
        if (kind === "area" && value > 0) positive.add(column);
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }
    if (stacking === "bar") {
      min = Math.min(min, row.floor);
      max = Math.max(max, top);
    }
    return row;
  });
  const bars: BarLayer[] = [];
  if (stacking === "bar") {
    for (const column of series) if (negative.has(column)) bars.push({ slot: column.slot, field: column.negative });
    bars.reverse();
    for (const column of series) if (positive.has(column)) bars.push({ slot: column.slot, field: column.positive });
  } else if (kind === "bar") {
    for (const column of series) bars.push({ slot: column.slot, field: column.value });
  }
  return { rows, bars, positive, axis: axis(min, max) };
}

export interface ScatterPoint {
  x: number;
  y: number;
  series: string;
}

export function scatterData(data: readonly ChartRow[], category: string, series: readonly LegendKey[]) {
  const points: ScatterPoint[] = [];
  let left = Infinity;
  let right = -Infinity;
  let bottom = Infinity;
  let top = -Infinity;
  for (const { key } of series) {
    for (const row of data) {
      const x = Number(row[category] ?? 0);
      const y = Number(row[key] ?? 0);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      points.push({ x, y, series: key });
      left = Math.min(left, x);
      right = Math.max(right, x);
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
    }
  }
  return { points, x: axis(left, right, true), y: axis(bottom, top, true) };
}

export interface Slice extends LegendKey {
  value: number;
}

export function slices(data: readonly ChartRow[], category: string, measure: string): Slice[] {
  const sorted = data.map(row => {
    const value = Number(row[measure]);
    return { key: String(row[category]), value: Number.isFinite(value) ? value : 0, slot: 0 };
  }).sort((a, b) => b.value - a.value);
  sorted.forEach((slice, slot) => { slice.slot = slot; });
  return sorted;
}
