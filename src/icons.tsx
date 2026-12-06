import { computed, Image, View } from "nsh"
import { color, type Look } from "./appearance"
import { fallbackGlyph, geometry, glyphByName, glyphByWordOrder, maxNameLength } from "./icons/catalog"

export type GlyphProps = { name: string; size?: number | "100%"; color?: string }
export type IconProps = Look & { name: string; size?: "sm" | "md" | "lg" | "xl"; color?: string }

const points = { sm: 14, md: 18, lg: 24, xl: 32 }

function matchName(name: string): number | undefined {
  if (name.length > maxNameLength) return undefined
  const direct = glyphByName[name]
  if (typeof direct === "number") return direct
  if (!name.includes("-")) return undefined
  const ordered = name.split("-").sort().join("-")
  return glyphByWordOrder[ordered] ?? glyphByName[ordered]
}

function resolveGlyph(name: string, trimmed: string): number {
  const direct = matchName(name)
  if (direct !== undefined) return direct
  const base = trimmed.replace(/[\s_]+/g, "-")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Za-z])(\d)/g, "$1-$2").toLowerCase()
  const normalized = base === name ? undefined : matchName(base)
  if (normalized !== undefined) return normalized
  if (/\d/.test(base)) {
    const digits = base.replace(/(\d)(?=\d)/g, "$1-")
    const compact = base.replace(/(\d)x-(\d)/g, "$1x$2")
    const split = base.replace(/(\d)x-(\d)/g, "$1-x-$2")
    const numeric = (digits !== base ? matchName(digits) : undefined)
      ?? (compact !== base ? matchName(compact) : undefined)
      ?? (split !== base ? matchName(split) : undefined)
    if (numeric !== undefined) return numeric
  }
  for (let end = base.lastIndexOf("-", maxNameLength); end > 0; end = base.lastIndexOf("-", end - 1)) {
    const prefix = matchName(base.slice(0, end))
    if (prefix !== undefined) return prefix
  }
  return fallbackGlyph
}

function sourceFor(name: string): string | undefined {
  if (typeof name !== "string") return undefined
  const trimmed = name.trim()
  if (!trimmed) return undefined
  const body = geometry[resolveGlyph(name, trimmed)]
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`)}`
}

export function Glyph(props: GlyphProps) {
  const source = computed(() => sourceFor(props.name))
  return (
    <If when={source()}>
      {(url) => <Image src={url()} fadeDuration={0} accessible={false} accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: props.size ?? 18, height: props.size ?? 18, objectFit: "contain", flexShrink: 0, tintColor: color(props.color) ?? "currentColor" }} />}
    </If>
  )
}

export function Icon(props: IconProps) {
  const size = () => points[props.size ?? "md"] ?? points.md
  return (
    <View class={props.class} style={[
      { width: size(), height: size(), alignItems: "center", justifyContent: "center", flexShrink: 0 },
      props.style,
    ]}>
      <Glyph name={props.name} size="100%" color={props.color} />
    </View>
  )
}
