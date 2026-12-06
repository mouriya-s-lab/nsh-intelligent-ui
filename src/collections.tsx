import { computed, platform, Text as NativeText, View, windowSize, type JSX } from "nsh";
import { Table as NativeTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "nsh/base";
import type { Look } from "./appearance";
import { Text } from "./typography";

export type ListMarker = "bullet" | "number" | "none";

export interface ListProps extends Look {
  items: readonly JSX.Element[];
  marker?: ListMarker;
  timeline?: boolean;
  accessibilityLabel?: string;
}

export interface ListItemProps extends Look {
  title: string;
  description?: string;
  marker?: string;
  children?: JSX.Element;
}

export interface TableProps extends Look {
  columns: readonly string[];
  rows: readonly (readonly JSX.Element[])[];
  accessibilityLabel?: string;
}

const entry = Symbol("ListItem");
type Entry = (() => JSX.Element) & { [entry]: ListItemProps };

function isEntry(node: JSX.Element): node is Entry {
  return typeof node === "function" && entry in node;
}

function slot(node: JSX.Element): JSX.Element {
  if (typeof node === "string" || typeof node === "number") return <Text text={String(node)} />;
  if (Array.isArray(node)) return node.map(slot);
  return node;
}

function hasDetail(item: ListItemProps): boolean {
  return Boolean(item.description) || "children" in item;
}

function EntryBody(props: { item: ListItemProps; inList?: boolean }) {
  return (
    <View class={props.item.class} style={props.item.style}>
      <Text text={props.item.title} class={props.inList && hasDetail(props.item) ? "font-semibold" : undefined} />
      <If when={props.item.description}>
        {(description) => <Text text={description()} class="mt-[2px] text-sm text-muted-foreground" />}
      </If>
      <If when={"children" in props.item}>
        <View class="mt-2">{slot(props.item.children)}</View>
      </If>
    </View>
  );
}

export function ListItem(props: ListItemProps): JSX.Element {
  return Object.assign(() => <EntryBody item={props} />, { [entry]: props });
}

interface MarkerLane {
  width: number;
  gap: number;
  spine: number;
  wide: boolean;
}

function markerLane(items: readonly JSX.Element[], marker: ListMarker, timeline: boolean): MarkerLane {
  let custom = false;
  for (const item of items) {
    if (!isEntry(item)) continue;
    const label = item[entry].marker;
    if (!label) continue;
    custom = true;
    if (label.length > 2) {
      const compact = windowSize().width <= 640;
      const width = compact ? 64 : 76;
      return {
        width,
        gap: compact ? 20 : timeline ? 24 : 16,
        spine: timeline ? width + (compact ? 10 : 8) : width / 2,
        wide: true,
      };
    }
  }
  const width = !custom && marker === "none" ? 0 : !custom && marker === "bullet" && !timeline ? 14 : 24;
  return { width, gap: width === 0 ? 0 : width === 14 ? 8 : 12, spine: width / 2, wide: false };
}

function Marker(props: { custom: string; mode: ListMarker; ordinal: number; lane: MarkerLane; timeline: boolean }) {
  const badge = computed(() => {
    const label = props.custom;
    if (/^[a-z\d]{1,2}$/i.test(label)) return { text: label, size: 20 };
    if (!label && props.mode === "number") return { text: String(props.ordinal), size: 24 };
    return undefined;
  });
  const label = computed(() => props.custom && !badge() ? props.custom : undefined);
  const diameter = () => props.timeline ? 9 : 5;
  return (
    <View
      accessibilityElementsHidden={platform.os === "web" && !props.custom}
      style={{ width: props.lane.width, marginRight: props.lane.gap, minHeight: 24, flexShrink: 0, position: "relative" }}
    >
      <If when={label()}>
        {(text) => <NativeText class="text-[13px] text-muted-foreground tabular-nums" style={{ lineHeight: 24 }}>{text()}</NativeText>}
      </If>
      <If when={badge()}>
        {(mark) => (
          <View
            class="items-center justify-center rounded-full bg-foreground"
            style={{
              position: "absolute",
              left: props.lane.spine - mark().size / 2,
              top: (24 - mark().size) / 2,
              minWidth: mark().size,
              height: mark().size,
            }}
          >
            <NativeText class="text-[12px] font-semibold text-background tabular-nums">{mark().text}</NativeText>
          </View>
        )}
      </If>
      <If when={(!props.custom && props.mode === "bullet") || (label() && props.timeline && props.lane.wide)}>
        <View
          accessibilityElementsHidden
          class={props.timeline ? "rounded-full border-2 border-foreground bg-background" : "rounded-full bg-muted-foreground"}
          style={{
            position: "absolute",
            left: props.lane.spine - diameter() / 2,
            top: (24 - diameter()) / 2,
            width: diameter(),
            height: diameter(),
            pointerEvents: "none",
          }}
        />
      </If>
    </View>
  );
}

function ListRow(props: { item: JSX.Element; index: number; last: boolean; mode: ListMarker; timeline: boolean; lane: MarkerLane }) {
  const detail = () => {
    const item = props.item;
    return isEntry(item) ? item[entry] : undefined;
  };
  const rich = () => {
    const item = detail();
    return item !== undefined && hasDetail(item);
  };
  return (
    <View
      web={{ element: "li" }}
      role={platform.os === "web" ? undefined : "group"}
      style={{ flexDirection: "row", alignItems: "flex-start", position: "relative", paddingBottom: props.timeline ? (props.last ? 0 : 18) : rich() ? 4 : 0 }}
    >
      <If when={props.timeline && !props.last && (props.mode !== "none" || props.lane.wide)}>
        <View accessibilityElementsHidden class="bg-border" style={{ position: "absolute", left: props.lane.spine - 0.5, top: 26, bottom: 2, width: 1, pointerEvents: "none" }} />
      </If>
      <If when={props.lane.width > 0}>
        <Marker mode={props.mode} custom={detail()?.marker ?? ""} ordinal={props.index + 1} lane={props.lane} timeline={props.timeline} />
      </If>
      <View class="min-w-0 flex-1">
        <If when={detail()} else={() => slot(props.item)}>
          {(item) => <EntryBody item={item()} inList />}
        </If>
      </View>
    </View>
  );
}

export function List(props: ListProps) {
  const items = computed(() => {
    const values = props.items;
    return values.some(Array.isArray) ? values.flat() : values;
  });
  const mode = () => props.marker ?? "bullet";
  const lane = computed(() => markerLane(items(), mode(), Boolean(props.timeline)));
  const last = computed(() => {
    const values = items();
    let i = values.length - 1;
    while (i >= 0 && values[i] == null) i--;
    return i;
  });
  return (
    <View
      web={{ element: mode() === "number" ? "ol" : "ul" }}
      role="list"
      accessibilityLabel={props.accessibilityLabel}
      class={props.class}
      style={[{ gap: props.timeline ? 0 : 10 }, props.style]}
    >
      <Each of={items()} key="index">
        {(item, index) => (
          <If when={item() != null}>
            <ListRow item={item()} index={index()} last={index() === last()} mode={mode()} timeline={Boolean(props.timeline)} lane={lane()} />
          </If>
        )}
      </Each>
    </View>
  );
}

const numberText = /^[+−-]?[$£€₹¥]?\s?[0-9][0-9,]*(?:\.[0-9]+)?\s?(?:bn|[%kKmMbB])?$/;
const emptyNumber = /^(?:n\/a|[-–—])$/i;
const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function numericColumn(rows: TableProps["rows"], column: number): boolean {
  let found = false;
  for (const row of rows) {
    const value = row[column];
    if (value == null || value === "") continue;
    if (typeof value === "string") {
      const text = value.trim();
      if (emptyNumber.test(text)) continue;
      if (!numberText.test(text)) return false;
    } else if (typeof value !== "number") {
      return false;
    }
    found = true;
  }
  return found;
}

function scalarText(value: JSX.Element): string | undefined {
  if (value == null) return "";
  if (typeof value === "number") return numberFormat.format(value);
  if (typeof value === "boolean") return String(value);
  if (typeof value === "string") return value;
  return undefined;
}

const cellClass = "min-w-0 flex-1 justify-center px-3 py-2";

function DataCell(props: { value: JSX.Element; numeric: boolean }) {
  const text = computed(() => scalarText(props.value));
  return (
    <TableCell class={cellClass}>
      <If when={text() !== undefined} else={() => props.value}>
        <Text text={text() ?? ""} class={props.numeric ? "self-stretch text-right tabular-nums" : "self-stretch text-left"} />
      </If>
    </TableCell>
  );
}

export function Table(props: TableProps) {
  const columns = computed(() => props.columns);
  const rows = computed(() => props.rows);
  const numeric = computed(() => columns().map((_, column) => numericColumn(rows(), column)));
  return (
    <NativeTable accessibilityLabel={props.accessibilityLabel} class={props.class} style={props.style}>
      <TableHeader class="bg-muted">
        <TableRow class="border-b border-border">
          <Each of={columns()} key="index">
            {(column, i) => (
              <TableHead class={cellClass}>
                <NativeText class="self-stretch text-sm font-semibold text-foreground" style={{ textAlign: numeric()[i()] ? "right" : "left" }}>{column()}</NativeText>
              </TableHead>
            )}
          </Each>
        </TableRow>
      </TableHeader>
      <TableBody>
        <Each of={rows()} key="index">
          {(row) => (
            <TableRow class="border-b border-border">
              <Each of={columns()} key="index">
                {(_, i) => <DataCell value={row()[i()]} numeric={numeric()[i()] === true} />}
              </Each>
            </TableRow>
          )}
        </Each>
      </TableBody>
    </NativeTable>
  );
}
