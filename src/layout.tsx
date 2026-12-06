import { computed, context, signal, View, windowSize, type DimensionValue, type JSX, type StyleProp, type ViewStyle } from "nsh";
import { color, radius, type Look, type Radius } from "./appearance";

type Align = "start" | "center" | "end" | "stretch";
type Justify = "start" | "center" | "end" | "between";

export type ColProps = Look & { children: JSX.Element; gap?: number; align?: Align };
export type RowProps = ColProps & { justify?: Justify; wrap?: boolean };
export type BoxProps = Omit<RowProps, "children"> & {
  children?: JSX.Element;
  direction?: "row" | "col";
  padding?: number;
  background?: string;
  radius?: Radius;
  border?: boolean;
  width?: number | string;
  height?: number | string;
  flex?: number;
};
export type GridProps = Look & { children: JSX.Element; columns?: number; minChildWidth?: number; gap?: number };
export type CardProps = Look & { children: JSX.Element; variant?: "outline" | "soft"; gap?: number; padding?: number };

const pageInk = { primary: "text-foreground", secondary: "text-muted-foreground", surface: "bg-card" };
const cardInk = { ...pageInk, primary: "" };
const lightInk = { boxClass: "text-white", primary: "", secondary: "text-[#ffffffb8]", surface: "bg-[#ffffff0a]" };
const darkInk = { boxClass: "text-[#0d0d0d]", primary: "", secondary: "text-[#0d0d0db8]", surface: "bg-[#0d0d0d0a]" };
type RGB = readonly [red: number, green: number, blue: number];
type Backdrop = () => RGB | undefined;
type Paint = RGB | "clear" | "unknown";

const Layout = context({
  inCard: false,
  inFlow: (): boolean => false,
  ink: () => pageInk,
  backdrop: (): RGB | undefined => backdropOf(paintedColor(color("canvas"))),
});

export function useTextInk() {
  return Layout().ink;
}

function space(steps: number | undefined) {
  return steps !== undefined && Number.isFinite(steps) ? 4 * Math.max(0, steps) : undefined;
}

function dimension(value: BoxProps["width"]): DimensionValue | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? Math.max(0, value) : undefined;
  if (value === undefined) return undefined;
  const text = value.trim();
  if (text === "auto") return text;
  const match = /^(\d+(?:\.\d+)?)(px|%|rem|vw|vh)?$/.exec(text);
  if (!match) return undefined;
  const size = Number(match[1]);
  if (!Number.isFinite(size)) return undefined;
  switch (match[2]) {
    case "%": return `${size}%`;
    case "rem": return size * 16;
    case "vw": return size * windowSize().width / 100;
    case "vh": return size * windowSize().height / 100;
    case "px":
    case undefined: return size;
  }
}

function channel(value: number) {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function contrastInk(r: number, g: number, b: number) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b) > 0.36 ? darkInk : lightInk;
}

function backdropOf(paint: Paint, parent?: Backdrop): RGB | undefined {
  if (paint === "clear") return parent?.();
  return paint === "unknown" ? undefined : paint;
}

function sourceOver(r: number, g: number, b: number, alpha: number, parent?: Backdrop): Paint {
  if (alpha <= 0) return "clear";
  if (alpha >= 1) return [r, g, b];
  const base = parent?.();
  if (!base) return "unknown";
  return [
    base[0] + (r - base[0]) * alpha,
    base[1] + (g - base[1]) * alpha,
    base[2] + (b - base[2]) * alpha,
  ];
}

const rgbNumber = String.raw`([+-]?(?:\d*\.\d+|\d+))`;
const commaRGB = new RegExp(`^rgba?\\(\\s*${rgbNumber}\\s*,\\s*${rgbNumber}\\s*,\\s*${rgbNumber}(?:\\s*,\\s*${rgbNumber}(%?))?\\s*\\)$`, "i");
const spaceRGB = new RegExp(`^rgba?\\(\\s*${rgbNumber}\\s+${rgbNumber}\\s+${rgbNumber}(?:\\s*/\\s*${rgbNumber}(%?))?\\s*\\)$`, "i");

function rgbChannel(value: string) {
  return Math.max(0, Math.min(255, Number(value)));
}

function paintedColor(background: ViewStyle["backgroundColor"], parent?: Backdrop): Paint {
  if (background == null) return "clear";
  if (typeof background !== "string") return "unknown";
  const text = background.trim();
  if (!text || /^transparent$/i.test(text)) return "clear";
  const hex = /^#([\da-f]{3,4}|[\da-f]{6}(?:[\da-f]{2})?)$/i.exec(text);
  if (hex) {
    const digits = hex[1];
    const value = parseInt(digits, 16);
    if (digits.length <= 4) {
      const rgb = digits.length === 4 ? value >> 4 : value;
      return sourceOver((rgb >> 8) * 17, ((rgb >> 4) & 15) * 17, (rgb & 15) * 17, digits.length === 4 ? (value & 15) / 15 : 1, parent);
    }
    const rgb = digits.length === 8 ? value >>> 8 : value;
    return sourceOver(rgb >> 16, (rgb >> 8) & 255, rgb & 255, digits.length === 8 ? (value & 255) / 255 : 1, parent);
  }
  const rgb = commaRGB.exec(text) ?? spaceRGB.exec(text);
  if (!rgb) return "unknown";
  const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]) / (rgb[5] === "%" ? 100 : 1);
  return sourceOver(rgbChannel(rgb[1]), rgbChannel(rgb[2]), rgbChannel(rgb[3]), alpha, parent);
}

function viewPaint(props: Look, background: ViewStyle["backgroundColor"], parent: Backdrop, fallback?: () => string | undefined): Paint {
  const image = styleValue(props.style, "backgroundImage");
  if (image && image.trim().toLowerCase() !== "none") return "unknown";
  if (background == null && (props.class || "").trim()) return "unknown";
  return paintedColor(background ?? fallback?.(), parent);
}

function layoutBackdrop(props: Look, parent: Backdrop, fallback?: () => string | undefined): Backdrop {
  return computed(() => backdropOf(viewPaint(props, styleValue(props.style, "backgroundColor"), parent, fallback), parent));
}

const rowClass = "flex-initial flex-row content-stretch items-center gap-[8px]";

function columnClass(compact: boolean, align?: Align) {
  const text = align === "center" ? "text-center" : align === "end" ? "text-end" : "";
  return `flex-initial flex-col content-stretch ${compact ? "gap-[12px]" : "gap-[24px]"} ${text}`;
}

function flexStyle(props: Pick<RowProps, "gap" | "align" | "justify" | "wrap">): ViewStyle {
  const { align, justify } = props;
  return {
    gap: space(props.gap),
    alignItems: align === "start" ? "flex-start" : align === "end" ? "flex-end" : align,
    justifyContent: justify === "start" ? "flex-start" : justify === "end" ? "flex-end" : justify === "between" ? "space-between" : justify,
    flexWrap: props.wrap ? "wrap" : undefined,
  };
}

export function Col(props: ColProps) {
  const parent = Layout();
  const scope = { ...parent, inFlow: () => props.gap === undefined || parent.inFlow(), backdrop: layoutBackdrop(props, parent.backdrop) };
  return (
    <Layout.Provider value={scope}>
      <View class={`${columnClass(parent.inFlow(), props.align)} ${props.class ?? ""}`} style={[flexStyle(props), props.style]}>
        {props.children}
      </View>
    </Layout.Provider>
  );
}

export function Row(props: RowProps) {
  const parent = Layout();
  const scope = { ...parent, backdrop: layoutBackdrop(props, parent.backdrop) };
  return (
    <Layout.Provider value={scope}>
      <View class={`${rowClass} ${props.class ?? ""}`} style={[flexStyle(props), props.style]}>{props.children}</View>
    </Layout.Provider>
  );
}

export function Box(props: BoxProps) {
  const parent = Layout();
  const background = computed(() => styleValue(props.style, "backgroundColor") ?? color(props.background, true));
  const paint = computed(() => viewPaint(props, background(), parent.backdrop));
  const ink = computed(() => {
    const value = paint();
    return typeof value === "string" ? undefined : contrastInk(...value);
  });
  const scope = {
    inCard: parent.inCard,
    inFlow: () => (props.direction !== "row" && props.gap === undefined) || parent.inFlow(),
    ink: () => ink() ?? parent.ink(),
    backdrop: () => backdropOf(paint(), parent.backdrop),
  };
  return (
    <Layout.Provider value={scope}>
      <View
        class={`${props.direction === "row" ? rowClass : columnClass(parent.inFlow(), props.align)} ${ink()?.boxClass ?? ""} ${props.border ? "border border-border" : ""} ${props.class ?? ""}`}
        style={[
          flexStyle(props),
          {
            boxSizing: "border-box",
            width: dimension(props.width),
            height: dimension(props.height),
            flex: props.flex !== undefined ? `${Math.max(0, props.flex)} 1 0%` : typeof props.width === "number" ? "none" : undefined,
            padding: space(props.padding),
            borderRadius: radius(props.radius),
            overflow: props.radius !== undefined ? "hidden" : undefined,
          },
          props.style,
          background() !== undefined && { backgroundColor: background() },
        ]}
      >
        {props.children}
      </View>
    </Layout.Provider>
  );
}

function styleValue<K extends "backgroundColor" | "backgroundImage" | "gap" | "columnGap">(style: StyleProp<ViewStyle>, key: K): ViewStyle[K] {
  if (!style) return undefined;
  if (!(Symbol.iterator in style)) {
    const value = style[key];
    return typeof value === "string" && !value.trim() ? undefined : value;
  }
  for (let i = style.length - 1; i >= 0; i--) {
    const value = styleValue(style[i], key);
    if (value != null) return value;
  }
  return undefined;
}

export function Grid(props: GridProps) {
  const parent = Layout();
  const scope = { ...parent, backdrop: layoutBackdrop(props, parent.backdrop) };
  const trackWidth = signal<number>();
  const gridStyle = (): ViewStyle => {
    const gap = space(props.gap) ?? 12;
    let columns = Math.min(12, Math.max(1, Math.round(props.columns ?? 2)));
    const minimum = props.minChildWidth;
    if (minimum !== undefined && minimum > 0) {
      const width = trackWidth();
      if (width !== undefined) {
        const spacing = styleValue(props.style, "columnGap") ?? styleValue(props.style, "gap") ?? gap;
        const gutter = typeof spacing === "number" ? spacing : width * parseFloat(spacing) / 100;
        columns = Math.min(columns, Math.max(1, Math.floor((width + gutter) / (minimum + gutter))));
      }
    }
    return { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap };
  };
  return (
    <Layout.Provider value={scope}>
      <View class={`grid flex-initial ${props.class ?? ""}`} style={[gridStyle(), props.style]}>
        {props.children}
        <If when={(props.minChildWidth ?? 0) > 0}>
          <View
            class="pointer-events-none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ position: "absolute", gridColumn: "1 / -1", top: 0, left: 0, right: 0, height: 0 }}
            onLayout={({ bounds }) => trackWidth.set(bounds.size.width)}
          />
        </If>
      </View>
    </Layout.Provider>
  );
}

export function Card(props: CardProps) {
  const parent = Layout();
  const scope = {
    inCard: true,
    inFlow: () => props.gap === undefined || parent.inFlow(),
    ink: () => cardInk,
    backdrop: layoutBackdrop(props, parent.backdrop, () => color(props.variant === "soft" ? "surface" : "canvas")),
  };
  return (
    <Layout.Provider value={scope}>
      <View
        class={`flex-initial flex-col w-full gap-[12px] border text-[14px] leading-[1.55] ${props.variant === "soft" ? "bg-card text-card-foreground border-transparent" : "bg-background text-foreground border-border"} ${props.class ?? ""}`}
        style={[
          {
            boxSizing: "border-box",
            padding: space(props.padding) ?? (parent.inCard || windowSize().width <= 640 ? 16 : 20),
            gap: space(props.gap),
            borderRadius: radius(parent.inCard ? "lg" : "xl"),
          },
          props.style,
        ]}
      >
        {props.children}
      </View>
    </Layout.Provider>
  );
}

export function Divider(props: Look) {
  return <View class={`w-full h-px flex-none bg-border ${props.class ?? ""}`} style={props.style} />;
}

export function Spacer(props: Look) {
  return <View class={`flex-auto ${props.class ?? ""}`} style={props.style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}
