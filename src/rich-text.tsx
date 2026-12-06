import { Clipboard, Scroll, Text, View, effect, signal, type ClipboardWrite } from "nsh";
import { Button, TextView, type MarkdownOptions, type TextViewBlock, type TextViewClasses, type TextViewInline } from "nsh/base";
import type { Look } from "./appearance";

export type MarkdownProps = Look & { text: string };
export type MathProps = Look & { tex: string; inline?: boolean };
export type CodeProps = Look & { code: string; language?: string };

const proseOptions: MarkdownOptions = { html: false, images: false, math: false, alerts: false };

const proseClasses: TextViewClasses = {
  heading: "text-foreground font-semibold",
  heading1: "text-[22px] leading-[29px]",
  heading2: "text-[19px] leading-[26px]",
  heading3: "text-base leading-[22px]",
  heading4: "text-base leading-[22px]",
  list: "gap-1.5",
  listMarker: "text-muted-foreground",
  blockquote: "border-l-[3px] border-border bg-muted py-3 px-4",
  code: "font-mono text-sm bg-muted rounded px-1",
  codeBlockCode: "font-mono text-[13px] leading-[21px]",
  tableHead: "bg-muted",
  tableHeaderCell: "text-[13px] font-semibold",
  tableCell: "text-sm",
};

function restrictInlineLinks(nodes: TextViewInline[]): void {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if ("content" in node && node.content) restrictInlineLinks(node.content);
    if (node.type === "link") {
      const url = URL.parse(node.url);
      if (url && (url.protocol === "https:" || url.protocol === "http:")) node.url = url.href;
      else nodes[i] = { type: "textStyle", content: node.content };
    }
  }
}

function restrictBlockLinks(blocks: TextViewBlock[]): void {
  for (const block of blocks) {
    if ("content" in block && block.content) restrictInlineLinks(block.content);
    if ("children" in block && block.children) restrictBlockLinks(block.children);
    if (block.type === "details") restrictInlineLinks(block.summary);
    if (block.type === "list") {
      for (const item of block.items) restrictBlockLinks(item.children);
    }
    if (block.type === "table") {
      for (const cell of block.head) restrictInlineLinks(cell.content);
      for (const row of block.rows ?? []) {
        for (const cell of row) restrictInlineLinks(cell.content);
      }
    }
  }
}

function proseDocument(text: string) {
  const document = TextView.parse(text, proseOptions);
  restrictBlockLinks(document.blocks);
  if (document.footnotes) {
    for (const note of document.footnotes) restrictBlockLinks(note.children);
  }
  return document;
}

export function Markdown(props: MarkdownProps) {
  return (
    <TextView
      class={`min-w-0 text-base leading-[26px] text-foreground ${props.class ?? ""}`}
      style={props.style}
      classes={proseClasses}
      document={proseDocument(props.text)}
      links="open"
      selectable
    />
  );
}

export function Math(props: MathProps) {
  return (
    <If when={props.inline} else={
      <Scroll horizontal class={`min-w-0 py-1 ${props.class ?? ""}`} style={props.style} contentClass="grow flex-row justify-center">
        <TextView
          class="shrink-0 text-[18px] text-foreground"
          accessible
          accessibilityLabel={props.tex}
          document={{ blocks: [{ type: "math", tex: props.tex }] }}
        />
      </Scroll>
    }>
      <View
        class={`self-start w-fit ${props.class ?? ""}`}
        style={props.style}
        accessible
        accessibilityLabel={props.tex}
        copyText={`$${props.tex}$`}
      >
        <TextView document={{ blocks: [{ type: "paragraph", content: [{ type: "math", tex: props.tex }] }] }} />
      </View>
    </If>
  );
}

const copyFeedback = {
  idle: { text: "Copy", label: "Copy code" },
  written: { text: "Copied", label: "Copied" },
  requested: { text: "Copy requested", label: "Copy requested" },
  failed: { text: "Couldn't copy", label: "Couldn't copy code" },
} satisfies Record<"idle" | ClipboardWrite, { text: string; label: string }>;

export function Code(props: CodeProps) {
  const state = signal<"idle" | ClipboardWrite>("idle", { equals: false });
  effect(() => {
    if (state() === "idle") return;
    const timer = setTimeout(() => state.set("idle"), 1500);
    return () => clearTimeout(timer);
  });
  async function copy() {
    try {
      state.set(await Clipboard.writeText(props.code));
    } catch {
      state.set("failed");
    }
  }
  return (
    <View class={`min-w-0 overflow-hidden rounded-lg border border-border bg-muted ${props.class ?? ""}`} style={props.style}>
      <View class="flex-row items-center justify-between gap-2 border-b border-border pl-3.5 pr-2 py-1.5">
        <Text class="shrink text-xs text-muted-foreground">{props.language || "code"}</Text>
        <Button
          class="shrink-0 rounded-md px-2 py-1 hover:bg-accent active:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          accessibilityLabel={copyFeedback[state()].label}
          accessibilityLiveRegion="polite"
          onPress={copy}
        >
          <Text class="text-xs text-muted-foreground">{copyFeedback[state()].text}</Text>
        </Button>
      </View>
      <Scroll horizontal contentClass="px-4 py-3.5">
        <Text class="select-text font-mono text-[13px] leading-[21px] text-foreground">{props.code}</Text>
      </Scroll>
    </View>
  );
}
