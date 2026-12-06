import { colorScheme, token, type StyleProp, type ViewStyle } from "nsh";

export interface Look<S = ViewStyle> {
  class?: string;
  style?: StyleProp<S>;
}

export type Radius = "sm" | "md" | "lg" | "xl" | "full" | number;

export function radius(value?: Radius): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "number") return Math.max(0, value);
  if (value === "full") return 999;
  const unit = token("radius");
  switch (value) {
    case "sm": return Math.max(0, unit - 4);
    case "md": return Math.max(0, unit - 2);
    case "lg": return unit;
    case "xl": return unit + 4;
  }
}

const status = {
  info: ["#175cad", "#deedfc", "#9ccaff", "#163654"],
  success: ["#176440", "#dcf2e5", "#88dcab", "#183c2a"],
  warning: ["#805217", "#faedcf", "#f0c075", "#452f18"],
  danger: ["#a62f42", "#f9e2e6", "#ffacb8", "#4d202a"],
  purple: ["#694799", "#efe7fb", "#caa7f7", "#372647"],
  pink: ["#9b3c73", "#f8e2ef", "#f1a4d0", "#482339"],
} as const;

const cssNumber = String.raw`[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?`;
const hue = `${cssNumber}(?:deg|grad|rad|turn)?`;
const alpha = `${cssNumber}%?`;
const channel = `(?:${alpha}|none)`;
const modernHsl = `(?:${hue}|none)\\s+${channel}\\s+${channel}(?:\\s*/\\s*${channel})?`;
const legacyHsl = `${hue}\\s*,\\s*${cssNumber}%\\s*,\\s*${cssNumber}%(?:\\s*,\\s*${alpha})?`;
const hslLiteral = new RegExp(`^hsla?\\(\\s*(?:${modernHsl}|${legacyHsl})\\s*\\)$`, "i");

export function color(value?: string, background = false): string | undefined {
  switch (value) {
    case undefined: return undefined;
    case "ink": return token("foreground");
    case "muted": case "faint": return token("muted-foreground");
    case "canvas": return token("background");
    case "surface": return token("card");
    case "surface-strong": return token("muted");
    case "border": return token("border");
    case "chart1": return token("chart-1");
    case "chart2": return token("chart-2");
    case "chart3": return token("chart-3");
    case "chart4": return token("chart-4");
    case "chart5": return token("chart-5");
    case "chart6": return colorScheme() === "dark" ? "#d2a1de" : "#865093";
    case "info": case "success": case "warning": case "danger": case "purple": case "pink":
      return status[value][(colorScheme() === "dark" ? 2 : 0) + (background ? 1 : 0)];
    default: {
      const literal = value.trim();
      if (/^(?:#[\da-f]{3,8}|[a-z]+|(?:rgb|hsl|oklch)a?\([\d.%+,/\s-]+\))$/i.test(literal)) return literal;
      return hslLiteral.test(literal) ? literal.toLowerCase().replace(/\bnone\b/g, "0") : undefined;
    }
  }
}
