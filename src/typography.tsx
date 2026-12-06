import { Text as NativeText, View, windowSize, type JSX, type TextStyle } from "nsh";
import { Link as NativeLink } from "nsh/base";
import { color, type Look } from "./appearance";
import { Glyph } from "./icons";
import { useTextInk } from "./layout";

type TextLook = Look<TextStyle>;
type Content<T = string> = { text: T; children?: never } | { text?: never; children: JSX.Element };
type InlineContent = string | readonly JSX.Element[];

const headings = {
  sm: { level: 4, metrics: "text-[15px] leading-[1.5]" },
  md: { level: 3, metrics: "text-[17px] leading-[1.4] tracking-[-0.2px]" },
  lg: { level: 2, metrics: "text-[21px] leading-[1.3] tracking-[-0.55px]" },
  xl: { level: 2, metrics: "text-[25px] leading-[1.2] tracking-[-0.8px]" },
  "2xl": { level: 2, metrics: "text-[32px] leading-[1.15] tracking-[-1px]" },
  "3xl": { level: 1, metrics: "text-[40px] leading-[1.1] tracking-[-1.4px]" },
};

const compactHeadingSizes = { lg: "text-[19px]", "2xl": "text-[28px]", "3xl": "text-[34px]" };
const paragraphs = {
  xs: "text-[12px] leading-[1.6]",
  sm: "text-[14px] leading-[1.55]",
  md: "text-[16px] leading-[1.6]",
  lg: "text-[18px] leading-[1.55]",
};
const weights = { normal: 440, medium: 560, semibold: 640 };
const linkClass = "underline underline-offset-[3px] decoration-foreground/10 hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[3px]";
const marks = /`([^`\n]+)`|(\*\*[^*\n]+?\*\*|__[^_\n]+?__)|~~([^~\n]+?)~~|(\*[^*\s][^*\n]*?\*|_[^_\s][^_\n]*?_)|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

export type TitleProps = TextLook & Content & { size?: keyof typeof headings; color?: string };
export type TextProps = TextLook & Content<InlineContent> & {
  size?: keyof typeof paragraphs;
  color?: string;
  weight?: keyof typeof weights;
  italic?: boolean;
  lineThrough?: boolean;
  tabularNums?: boolean;
  maxLines?: number;
};
export type CaptionProps = TextLook & Content & { color?: string };
export type LabelProps = TextLook & Content;
export type BadgeProps = Look & {
  text: string;
  color?: "neutral" | "info" | "success" | "warning" | "danger" | "purple" | "pink";
  icon?: string;
};
export type LinkProps = TextLook & Content & { url: string };
export type QuoteProps = Look & Content & { cite?: JSX.Element };

function withClass(base: string, custom?: string): string {
  return custom ? `${base} ${custom}` : base;
}

function webDestination(value: string) {
  const href = value.trim();
  const url = URL.parse(href);
  return url && (url.protocol === "https:" || url.protocol === "http:") ? { href, hostname: url.hostname } : null;
}

function CodeSpan(props: { text: string }) {
  const ink = useTextInk();
  return <NativeText class={`font-mono ${ink().surface}`} style={{ fontSize: "0.88em", borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 }}>{props.text}</NativeText>;
}

function mark(match: RegExpMatchArray, strong: number): JSX.Element {
  const [, code, bold, strike, emphasis, label, url] = match;
  if (code !== undefined) return <CodeSpan text={code} />;
  if (bold !== undefined) {
    return <NativeText web={{ element: "strong" }} style={{ fontWeight: strong }}>{inline(bold.slice(2, -2), strong)}</NativeText>;
  }
  if (strike !== undefined) return <NativeText class="line-through">{inline(strike, strong)}</NativeText>;
  if (emphasis !== undefined) {
    return <NativeText web={{ element: "em" }} class="italic">{inline(emphasis.slice(1, -1), strong)}</NativeText>;
  }
  const destination = webDestination(url);
  if (!destination) return inline(label, strong);
  return (
    <NativeLink href={destination.href} openWith="system" class={linkClass}>
      <NativeText>{inline(label, strong)}</NativeText>
    </NativeLink>
  );
}

function inline(source: string, strong: number): JSX.Element {
  let parts: JSX.Element[] | undefined;
  let start = 0;
  for (const match of source.matchAll(marks)) {
    parts ??= [];
    if (match.index > start) parts.push(source.slice(start, match.index));
    parts.push(mark(match, strong));
    start = match.index + match[0].length;
  }
  if (!parts) return source;
  if (start < source.length) parts.push(source.slice(start));
  return parts;
}

function inlinePart(part: JSX.Element, strong: number): JSX.Element {
  if (typeof part === "string") return inline(part, strong);
  return Array.isArray(part) ? part.map(child => inlinePart(child, strong)) : part;
}

function content(props: Content<InlineContent>, strong: number): JSX.Element {
  const text = props.text;
  if (text === undefined) return props.children;
  return typeof text === "string" ? inline(text, strong) : text.map(part => inlinePart(part, strong));
}

function headingClass(size: keyof typeof headings): string {
  const base = `font-[640] tabular-nums ${headings[size].metrics}`;
  if ((size === "lg" || size === "2xl" || size === "3xl") && windowSize().width <= 640) {
    return `${base} ${compactHeadingSizes[size]}`;
  }
  return base;
}

export function Title(props: TitleProps) {
  const ink = useTextInk();
  return (
    <NativeText
      role="header"
      accessibilityLevel={headings[props.size ?? "md"].level}
      class={withClass(`${ink().primary} ${headingClass(props.size ?? "md")}`, props.class)}
      style={[{ color: color(props.color) }, props.style]}
    >
      {content(props, 900)}
    </NativeText>
  );
}

export function Text(props: TextProps) {
  return (
    <NativeText
      class={withClass(props.size ? paragraphs[props.size] : "leading-[1.6]", props.class)}
      style={[
        {
          color: color(props.color),
          fontWeight: props.weight && weights[props.weight],
          fontStyle: props.italic ? "italic" : undefined,
          textDecorationLine: props.lineThrough ? "line-through" : undefined,
          fontVariant: props.tabularNums ? "tabular-nums" : undefined,
          numberOfLines: props.maxLines !== undefined && props.maxLines > 0 ? Math.round(props.maxLines) : undefined,
        },
        props.style,
      ]}
    >
      {content(props, 640)}
    </NativeText>
  );
}

export function Caption(props: CaptionProps) {
  const ink = useTextInk();
  return (
    <NativeText
      web={{ element: "p" }}
      class={withClass(`text-[12px] leading-[1.6] ${ink().secondary}`, props.class)}
      style={[{ color: color(props.color) }, props.style]}
    >
      {content(props, 640)}
    </NativeText>
  );
}

export function Label(props: LabelProps) {
  const ink = useTextInk();
  return (
    <NativeText
      class={withClass(`text-[16px] leading-[1.5] font-[440] tracking-[-0.16px] ${ink().primary}`, props.class)}
      style={props.style}
    >
      {props.text ?? props.children}
    </NativeText>
  );
}

function badgeTone(tone: BadgeProps["color"]) {
  const neutral = !tone || tone === "neutral";
  const ink = neutral ? "text-foreground" : `text-[${color(tone)}]`;
  return `${ink} bg-[${color(neutral ? "info" : tone, true)}]`;
}

export function Badge(props: BadgeProps) {
  return (
    <View
      accessible
      role="text"
      accessibilityLabel={props.text}
      copyText={props.text}
      class={withClass(`w-fit max-w-full min-h-[26px] flex-row items-center gap-[5px] px-[10px] py-[3px] rounded-full ${badgeTone(props.color)}`, props.class)}
      style={props.style}
    >
      <If when={props.icon}>{icon => (
        <View accessibilityElementsHidden class="shrink-0" style={{ marginLeft: -2 }}>
          <Glyph name={icon()} size={14} color="currentColor" />
        </View>
      )}</If>
      <NativeText class="min-w-0 shrink" style={{ fontSize: 13, lineHeight: 18, fontWeight: 560, numberOfLines: 1 }}>
        {props.text}
      </NativeText>
    </View>
  );
}

export function Link(props: LinkProps) {
  return (
    <If when={webDestination(props.url)} else={<NativeText class={props.class} style={props.style}>{props.text ?? props.children}</NativeText>}>
      {destination => (
        <NativeLink href={destination().href} openWith="system" class={withClass(linkClass, props.class)} style={props.style}>
          <NativeText>
            {(props.text ?? props.children) || destination().hostname}
            <View accessibilityElementsHidden style={{ marginLeft: 2, verticalAlign: "middle" }}>
              <Glyph name="arrow-up-right" size={14} color="currentColor" />
            </View>
          </NativeText>
        </NativeLink>
      )}
    </If>
  );
}

export function Quote(props: QuoteProps) {
  const ink = useTextInk();
  return (
    <View
      web={{ element: "blockquote" }}
      class={withClass(`flex-col gap-[4px] px-[16px] py-[14px] border-l-[3px] border-l-current rounded-r-[12px] ${ink().primary} ${ink().surface}`, props.class)}
      style={props.style}
    >
      <NativeText web={{ element: "p" }} class="text-[16px] leading-[1.6]">{content(props, 700)}</NativeText>
      <If when={props.cite}>{cite => (
        <NativeText class={`text-[13px] not-italic ${ink().secondary}`}>{inlinePart(cite(), 700)}</NativeText>
      )}</If>
    </View>
  );
}
