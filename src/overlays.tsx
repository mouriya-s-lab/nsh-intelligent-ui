import { computed, platform, signal, View, windowSize, type JSX, type ViewRef } from "nsh";
import {
  Button,
  Carousel as NativeCarousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  Popover as NativePopover,
} from "nsh/base";
import type { Look } from "./appearance";
import { Text } from "./typography";

type SlotItem = ViewRef | string | number;

function mapSlot(node: JSX.Element, render: (item: SlotItem) => JSX.Element): JSX.Element {
  if (typeof node === "function") return () => mapSlot(node(), render);
  if (Array.isArray(node)) return node.map((child) => mapSlot(child, render));
  if (node == null || typeof node === "boolean") return null;
  return render(node);
}

function content(item: SlotItem): JSX.Element {
  return typeof item === "string" || typeof item === "number" ? <Text text={String(item)} /> : item;
}

export type CarouselProps = Look & {
  children: JSX.Element;
  itemWidth?: number;
  gap?: number;
  accessibilityLabel?: string;
};

const arrowClass = "absolute top-1/2 -mt-[17px] size-[34px] items-center justify-center rounded-full border border-border bg-background/85 shadow-sm hover:bg-background focus-visible:outline-2 focus-visible:outline-ring disabled:hidden";
const arrowGlass = { backdropFilter: "blur(12px) saturate(1.4)" };

export function Carousel(props: CarouselProps) {
  const slide = (item: SlotItem) => (
    <CarouselItem
      class="min-w-0 max-w-[85%] shrink-0"
      style={{ width: Math.min(640, Math.max(80, props.itemWidth ?? 240)) }}
    >
      {content(item)}
    </CarouselItem>
  );

  return (
    <NativeCarousel
      accessibilityLabel={props.accessibilityLabel ?? "Carousel"}
      class={`relative min-w-0 ${props.class ?? ""}`}
      style={props.style}
    >
      <CarouselContent class="w-full py-1" style={{ gap: 4 * Math.max(0, props.gap ?? 3) }}>
        {mapSlot(props.children, slide)}
      </CarouselContent>
      <If when={platform.desktop}>
        <CarouselPrevious accessibilityLabel="Previous" class={`${arrowClass} left-2`} style={arrowGlass}>
          <View class="size-2 border-l-2 border-t-2 border-foreground" style={{ rotate: -45 }} />
        </CarouselPrevious>
        <CarouselNext accessibilityLabel="Next" class={`${arrowClass} right-2`} style={arrowGlass}>
          <View class="size-2 border-r-2 border-t-2 border-foreground" style={{ rotate: 45 }} />
        </CarouselNext>
      </If>
    </NativeCarousel>
  );
}

export type PopoverProps = Look & {
  trigger: JSX.Element;
  content: JSX.Element;
  accessibilityLabel?: string;
};

export function Popover(props: PopoverProps) {
  const open = signal(false);
  const panel = signal<ViewRef>();
  const triggerSlot = computed(() => props.trigger);
  const label = () => {
    const trigger = triggerSlot();
    if (props.accessibilityLabel !== undefined) return props.accessibilityLabel;
    if (typeof trigger === "string") return trigger.trim() || "Show details";
    if (trigger == null || typeof trigger === "boolean") return "Show details";
    return undefined;
  };
  let button: ViewRef | undefined;
  let tabbing = false;

  const close = (refocus: boolean) => {
    tabbing = false;
    open.set(false);
    if (refocus) button?.focus();
  };

  return (
    <View class="self-start" onFocusOut={() => { if (open()) close(tabbing); }}>
      <NativePopover
        open={open()}
        onOpenChange={(event) => {
          if (event.open) open.set(true);
          else close(event.reason === "cancel");
        }}
        onOpen={() => panel()?.focus()}
        onClose={() => panel.set(undefined)}
        placement="bottom"
        align="start"
        offset={8}
        margin={12}
        popupClass={`rounded-xl border border-border bg-popover px-[14px] py-3 shadow-lg ${props.class ?? ""}`}
        popupStyle={[{ maxWidth: Math.min(280, Math.max(0, windowSize().width - 24)) }, props.style]}
        trigger={
          <Button
            ref={button}
            hasPopup
            accessibilityLabel={label()}
            accessibilityControls={open() ? panel() : null}
            class="flex-row items-center gap-1 focus-visible:outline-2 focus-visible:outline-ring"
            style={{ pointerEvents: "box-only" }}
          >
            {mapSlot(triggerSlot(), content)}
          </Button>
        }
      >
        <View
          ref={(node) => panel.set(node)}
          role="dialog"
          accessibilityLabel={label()}
          accessibilityDescribedBy={label() === undefined ? button : undefined}
          focusable
          class="gap-2"
          onKeyDown={(event) => { tabbing = event.key === "Tab" && !event.defaultPrevented; }}
          onKeyUp={() => { tabbing = false; }}
          onFocus={() => { if (tabbing) close(true); }}
          onFocusOut={() => { if (tabbing) close(true); }}
        >
          {mapSlot(props.content, content)}
        </View>
      </NativePopover>
    </View>
  );
}
