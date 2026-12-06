import {
  Canvas, View, computed, context, token, windowSize,
  type CanvasRenderingContext2D, type CanvasSize, type DimensionValue, type JSX, type Path2D, type ViewStyle,
} from "nsh";
import { color, type Look } from "./appearance";
import { polygonPath, svgPath, transform, unitBox, viewBox, type ViewBox } from "./drawing/geometry";

export type SvgProps = Look & { children: JSX.Element; viewBox: string; label?: string; width?: string | number; height?: string | number };
export type GProps = Look & { children: JSX.Element; transform?: string; opacity?: number };

type Stroke = Look & { stroke?: string; strokeWidth?: number; opacity?: number };
type Paint = Stroke & { fill?: string };

export type CircleProps = Paint & { cx: number; cy: number; r: number };
export type EllipseProps = Paint & { cx: number; cy: number; rx: number; ry: number };
export type RectProps = Paint & { x: number; y: number; width: number; height: number; rx?: number };
export type LineProps = Stroke & { x1: number; y1: number; x2: number; y2: number };
export type PathProps = Paint & { d: string };
export type PolylineProps = Paint & { points: string };
export type PolygonProps = Paint & { points: string };
export type SvgTextProps = Look & { text: string; x: number; y: number; size?: number; fill?: string; anchor?: "start" | "middle" | "end"; weight?: "normal" | "medium" | "semibold" };

type Prepare = (cx: CanvasRenderingContext2D, size: CanvasSize) => boolean;
const Drawing = context<Prepare | undefined>(undefined);
const overlay: ViewStyle = { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" };
const standalone: ViewStyle = { position: "relative", width: 160, maxWidth: "100%", aspectRatio: 1, alignSelf: "center", marginHorizontal: "auto" };

function dimension(value?: string | number): DimensionValue | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? Math.max(0, value) : undefined;
  const source = value?.trim();
  if (!source || source === "auto") return source === "auto" ? "auto" : undefined;
  const match = /^(\d+(?:\.\d+)?)(px|%|vw|vh|rem|em)?$/.exec(source);
  if (!match) return undefined;
  const n = Number(match[1]);
  if (!Number.isFinite(n)) return undefined;
  switch (match[2]) {
    case "%": return `${n}%`;
    case "vw": return n * windowSize().width / 100;
    case "vh": return n * windowSize().height / 100;
    case "em": case "rem": return n * 16;
    default: return n;
  }
}

function fit(cx: CanvasRenderingContext2D, size: CanvasSize, [x, y, width, height]: ViewBox): boolean {
  if (width <= 0 || height <= 0 || size.width <= 0 || size.height <= 0) return false;
  const scale = Math.min(size.width / width, size.height / height);
  cx.setTransform(scale, 0, 0, scale, (size.width - width * scale) / 2 - x * scale, (size.height - height * scale) / 2 - y * scale);
  return true;
}

const defaultSpace: Prepare = (cx, size) => fit(cx, size, unitBox);

export function Svg(props: SvgProps): JSX.Element {
  const box = computed(() => viewBox(props.viewBox));
  const prepare: Prepare = (cx, size) => fit(cx, size, box());
  const label = () => props.label?.trim() || undefined;
  function layout(): ViewStyle {
    const [, , width, height] = box();
    return {
      position: "relative", alignSelf: "center", marginHorizontal: "auto",
      width: dimension(props.width) ?? "100%", height: dimension(props.height),
      maxWidth: props.width == null && width > 0 ? Math.max(280, width * 1.5) : "100%",
      aspectRatio: width > 0 && height > 0 ? width / height : undefined,
      ...props.style,
    };
  }
  return (
    <View class={props.class} style={layout()} accessible={!!label()} role={label() ? "image" : undefined}
      accessibilityLabel={label()} accessibilityElementsHidden={!label()} focusable={false}>
      <Drawing.Provider value={prepare}>{props.children}</Drawing.Provider>
    </View>
  );
}

function opacity(value?: number): number | undefined {
  return value !== undefined && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : undefined;
}

export function G(props: GProps): JSX.Element {
  const parent = Drawing();
  const prepareParent = parent ?? defaultSpace;
  const matrix = computed(() => transform(props.transform));
  const prepare: Prepare = (cx, size) => {
    if (!prepareParent(cx, size)) return false;
    const m = matrix();
    if (m) cx.transform(...m);
    return true;
  };
  return (
    <View class={props.class} style={[parent ? overlay : standalone, { opacity: opacity(props.opacity) }, props.style]} accessible={false} accessibilityElementsHidden={true}>
      <Drawing.Provider value={prepare}>{props.children}</Drawing.Provider>
    </View>
  );
}

function surface(props: Look & { opacity?: number }, draw: (cx: CanvasRenderingContext2D) => void): JSX.Element {
  const parent = Drawing();
  const prepare = parent ?? defaultSpace;
  return (
    <Canvas class={props.class} style={[parent ? overlay : standalone, { opacity: opacity(props.opacity) }, props.style]}
      accessible={false} accessibilityElementsHidden={true} draw={(cx, size) => { if (prepare(cx, size)) draw(cx); }} />
  );
}

function pigment(value: string): string | undefined {
  switch (value.trim().toLowerCase()) {
    case "none": return undefined;
    case "currentcolor": return token("foreground");
    default: return color(value);
  }
}

function paint(cx: CanvasRenderingContext2D, props: Paint, solid: boolean, path?: Path2D): void {
  const fill = props.fill !== undefined ? pigment(props.fill) : solid && props.stroke === undefined ? token("foreground") : undefined;
  if (fill) {
    cx.fillStyle = fill;
    cx.fill(path);
  }
  const stroke = props.stroke !== undefined ? pigment(props.stroke) : !solid ? token("foreground") : undefined;
  const width = props.strokeWidth !== undefined && Number.isFinite(props.strokeWidth) && props.strokeWidth >= 0 ? props.strokeWidth : solid ? 1 : 2;
  if (stroke && width > 0) {
    cx.strokeStyle = stroke;
    cx.lineWidth = width;
    cx.lineJoin = "round";
    cx.lineCap = "round";
    cx.stroke(path);
  }
}

function coordinate(value: number): number { return Number.isFinite(value) ? value : 0; }

export function Circle(props: CircleProps): JSX.Element {
  return surface(props, cx => {
    const r = coordinate(props.r);
    if (r <= 0) return;
    cx.beginPath();
    cx.arc(coordinate(props.cx), coordinate(props.cy), r, 0, 2 * Math.PI);
    cx.closePath();
    paint(cx, props, true);
  });
}

export function Ellipse(props: EllipseProps): JSX.Element {
  return surface(props, cx => {
    const rx = coordinate(props.rx), ry = coordinate(props.ry);
    if (rx <= 0 || ry <= 0) return;
    cx.beginPath();
    cx.ellipse(coordinate(props.cx), coordinate(props.cy), rx, ry, 0, 0, 2 * Math.PI);
    cx.closePath();
    paint(cx, props, true);
  });
}

export function Rect(props: RectProps): JSX.Element {
  return surface(props, cx => {
    const width = coordinate(props.width), height = coordinate(props.height);
    if (width <= 0 || height <= 0) return;
    const x = coordinate(props.x), y = coordinate(props.y);
    const r = Math.max(0, coordinate(props.rx ?? 0));
    const rx = Math.min(r, width / 2), ry = Math.min(r, height / 2);
    cx.beginPath();
    if (rx === 0) cx.rect(x, y, width, height);
    else if (rx === ry) cx.roundRect(x, y, width, height, rx);
    else {
      const q = Math.PI / 2;
      cx.moveTo(x + rx, y);
      cx.ellipse(x + width - rx, y + ry, rx, ry, 0, -q, 0);
      cx.ellipse(x + width - rx, y + height - ry, rx, ry, 0, 0, q);
      cx.ellipse(x + rx, y + height - ry, rx, ry, 0, q, 2 * q);
      cx.ellipse(x + rx, y + ry, rx, ry, 0, 2 * q, 3 * q);
      cx.closePath();
    }
    paint(cx, props, true);
  });
}

export function Line(props: LineProps): JSX.Element {
  return surface(props, cx => {
    cx.beginPath();
    cx.moveTo(coordinate(props.x1), coordinate(props.y1));
    cx.lineTo(coordinate(props.x2), coordinate(props.y2));
    paint(cx, props, false);
  });
}

export function Path(props: PathProps): JSX.Element {
  const geometry = computed(() => svgPath(props.d));
  return surface(props, cx => {
    const path = geometry();
    if (path) paint(cx, props, props.fill !== undefined, path);
  });
}

function pointShape(props: PolylineProps, closed: boolean): JSX.Element {
  const geometry = computed(() => polygonPath(props.points, closed));
  return surface(props, cx => {
    const path = geometry();
    if (path) paint(cx, props, closed, path);
  });
}

export function Polyline(props: PolylineProps): JSX.Element { return pointShape(props, false); }
export function Polygon(props: PolygonProps): JSX.Element { return pointShape(props, true); }

export function SvgText(props: SvgTextProps): JSX.Element {
  return surface(props, cx => {
    const size = props.size !== undefined && Number.isFinite(props.size) ? props.size : 12;
    if (size <= 0 || props.fill?.trim().toLowerCase() === "none") return;
    const weight = props.weight === "semibold" ? 640 : props.weight === "medium" ? 560 : 440;
    cx.fillStyle = (props.fill !== undefined ? pigment(props.fill) : undefined) ?? token("foreground");
    cx.font = `${weight} ${size}px system-ui`;
    cx.textAlign = props.anchor === "middle" ? "center" : props.anchor ?? "start";
    cx.textBaseline = "alphabetic";
    cx.fillText(props.text, coordinate(props.x), coordinate(props.y));
  });
}
