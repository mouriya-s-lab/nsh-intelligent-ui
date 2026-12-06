import { computed, OffscreenCanvas, Scroll, signal, Text, token, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { Area, Bar, Dot, Grid, Line, Pie, Plot, PlotAxis } from "nsh/base/plot";
import type { OrdinalScale, Scale } from "nsh/base/plot";
import type { Look } from "./appearance";
import { categoryData, categoryKey, columns, scatterData, seriesKeys, slices } from "./chart/data";
import type { Axis, CartesianType, CategoryRow, ChartRow, ChartType, LegendKey, ScatterPoint, Slice } from "./chart/data";

export type { ChartRow, ChartType } from "./chart/data";

export interface ChartProps extends Look {
  type: ChartType;
  data: readonly ChartRow[];
  x?: string;
  series?: readonly string[];
  format?: "number" | "percent";
  stacked?: boolean;
  height?: number;
}

type Source = { chart: ChartProps; category: string; keys: readonly string[] };

const chartTokens = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;
const noneHidden: ReadonlySet<string> = new Set();
const axisRows: CategoryRow[] = [];
const axisInsets = { paddingTop: 14, paddingBottom: 32 };

function ink(slot: number): string {
  const name = chartTokens[slot % 6];
  return name ? token(name) : "#4b9ca6";
}

function tint(color: string, alpha: number): string {
  return `${color.slice(0, 7)}${Math.round(alpha * (color.length === 9 ? parseInt(color.slice(7), 16) : 255)).toString(16).padStart(2, "0")}`;
}

function visibleItems<T extends LegendKey>(items: Accessor<T[]>) {
  const excluded = signal(noneHidden);
  const hidden = computed(() => {
    const set = excluded();
    return set.size && !items().some(item => !set.has(item.key)) ? noneHidden : set;
  });
  const visible = computed(() => hidden().size ? items().filter(item => !hidden().has(item.key)) : items());
  const toggle = (key: string) => {
    const set = hidden();
    if (!set.has(key) && !visible().some(item => item.key !== key)) return;
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    excluded.set(next);
  };
  return { hidden, visible, toggle };
}

function hoverReading(at: (index: number) => string) {
  const row = signal<number | null>(null);
  const text = computed(() => {
    const index = row();
    return index === null ? "" : at(index);
  });
  return { row, text, change: (event: { index: number | null }) => row.set(event.index) };
}

function HoverCard(props: { text: string }) {
  return <If when={props.text}><View class="rounded-md border border-border bg-popover px-3 py-2" style={{ pointerEvents: "none" }}>
    <Text class="text-popover-foreground" style={{ fontSize: 12 }}>{props.text}</Text>
  </View></If>;
}

function MoreButton(props: { expanded: boolean; label: string; onPress: () => void }) {
  return <View role="button" accessible accessibilityLabel={props.label} accessibilityState={{ expanded: props.expanded }} onPress={props.onPress}
    class="rounded-md px-2 py-1 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
    <Text class="text-muted-foreground" style={{ fontSize: 12 }}>{props.label}</Text>
  </View>;
}

function LegendItem(props: {
  item: LegendKey; hidden: boolean; disabled?: boolean; active?: boolean; value?: string; toggle: (key: string) => void;
  onPoint?: (key: string | null) => void;
}) {
  return <View role="button" accessible disabled={props.disabled} accessibilityLabel={props.value === undefined ? props.item.key : `${props.item.key}: ${props.value}`}
    accessibilityState={{ pressed: !props.disabled && !props.hidden }} onPress={() => props.toggle(props.item.key)}
    onMouseEnter={() => props.onPoint?.(props.item.key)} onMouseLeave={() => props.onPoint?.(null)}
    class="rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring" classList={{ "bg-muted": props.active }}
    style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: props.value === undefined ? 24 : 32, paddingHorizontal: 4, opacity: props.hidden ? 0.5 : 1 }}>
    <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: ink(props.item.slot) }} />
    <Text class="text-foreground" style={{ fontSize: 12, flexShrink: 1 }}>{props.item.key}</Text>
    <If when={props.value !== undefined}><Text class="text-muted-foreground" style={{ fontSize: 12, marginLeft: "auto", fontVariant: ["tabular-nums"] }}>{props.value}</Text></If>
  </View>;
}

function measureLabels(size: number) {
  const context = new OffscreenCanvas(1, 1).getContext("2d");
  context.font = `${size}px sans-serif`;
  return (label: string) => context.measureText(label).width;
}

function InlineLegend(props: { items: readonly LegendKey[]; hidden: ReadonlySet<string>; toggle: (key: string) => void }) {
  const width = signal(0);
  const expanded = signal(false);
  const measure = measureLabels(12);
  const sizes = computed(() => props.items.map(item => measure(item.key) + 23));
  const fit = computed(() => {
    const entries = sizes();
    const available = width();
    if (!available || entries.reduce((sum, size) => sum + size + 8, -8) <= available) return entries.length;
    let used = measure(`${entries.length} more`) + 24;
    let count = 0;
    for (const size of entries) {
      used += size + 8;
      if (used > available) break;
      count++;
    }
    return Math.max(1, count);
  });
  const shown = computed(() => expanded() || fit() >= props.items.length ? props.items : props.items.slice(0, fit()));
  return <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 8, rowGap: 2 }}
    onLayout={e => width.set(e.bounds.size.width)}>
    <Each of={shown()} key="index">{item => <LegendItem item={item()} hidden={props.hidden.has(item().key)} toggle={props.toggle} />}</Each>
    <If when={fit() < props.items.length}><MoreButton expanded={expanded()} label={expanded() ? "Show less" : `${props.items.length - fit()} more`} onPress={() => expanded.update(open => !open)} /></If>
  </View>;
}

function plotLabel(n: number): string {
  const magnitude = Math.abs(n);
  return magnitude >= 1e7 || magnitude > 0 && magnitude < 1e-4 ? n.toExponential().replace("e+", "e") : String(n);
}

function Plane(props: { height?: number; y: Axis; categories?: number; inset: number; children?: JSX.Element; legend: JSX.Element }) {
  const viewport = signal(0);
  const measure = measureLabels(11);
  const gutter = computed(() => Math.ceil(props.y.ticks.reduce((width, tick) => Math.max(width, measure(plotLabel(tick))), 0)) + 10);
  const planeWidth = computed(() => Math.max(viewport(), (props.categories ?? 0) * 72));
  return <View style={{ minWidth: 0 }}>
    <View style={{ flexDirection: "row", flexShrink: 0, height: (props.height ?? 250) + axisInsets.paddingTop + axisInsets.paddingBottom }}>
      <View style={[axisInsets, { width: gutter() }]}>
        <Plot data={axisRows} yScale={{ type: "linear", domain: props.y.domain }} interactive={false} accessibilityElementsHidden style={{ flex: 1 }}>
          <PlotAxis placement="right" labelPlacement="inside" tickValues={props.y.ticks} format={plotLabel} labelClass="text-muted-foreground"
            labelStyle={{ paddingRight: 6, fontSize: 11, translate: [0, 6] }} />
        </Plot>
      </View>
      <Scroll horizontal scrollable={planeWidth() > viewport()} onLayout={e => viewport.set(e.bounds.size.width)}
        style={{ flex: 1, minWidth: 0 }} contentStyle={{ height: "100%", flexDirection: "row" }}>
        <View style={[axisInsets, { width: planeWidth(), height: "100%", paddingHorizontal: props.inset }]}>
          {props.children}
        </View>
      </Scroll>
    </View>
    {props.legend}
  </View>;
}

function CategoryChart(props: Source & { kind: CartesianType }) {
  const all = computed(() => columns(props.keys, props.category));
  const legend = visibleItems(all);
  const stacking = computed(() => props.chart.stacked && props.kind !== "line" ? props.kind : undefined);
  const model = computed(() => categoryData(props.chart.data, props.category, legend.visible(), props.kind, stacking()));
  const categoryFormat = computed(() => {
    const rows = model().rows;
    return (index: number) => rows[index]?.label ?? "";
  });
  const xScale = computed<Scale>(() => props.kind === "bar"
    ? { type: "band", paddingInner: 0.2, paddingOuter: 0.1, groupPadding: 0.08, maxBandWidth: stacking() ? 16 : 17 * legend.visible().length }
    : { type: "point" });
  const hover = hoverReading(index => {
    const row = model().rows[index];
    if (!row) return "";
    return [row.label, ...legend.visible().map(series => `${series.key}: ${row[series.value]}`)].join("\n");
  });
  return <Plane height={props.chart.height} y={model().axis} categories={model().rows.length} inset={props.kind === "bar" ? 0 : 36}
    legend={<InlineLegend items={all()} hidden={legend.hidden()} toggle={legend.toggle} />}>
    <Plot data={model().rows} xScale={xScale()} yScale={{ type: "linear", domain: model().axis.domain }}
      style={{ flex: 1 }} class="focus-visible:outline-2 focus-visible:outline-ring"
      accessibilityLabel={`${stacking() ? "Stacked " : ""}${props.kind} chart by ${props.category}: ${legend.visible().map(s => s.key).join(", ")}`}
      accessibilityValue={hover.text() ? { text: hover.text() } : null} onHoverChange={hover.change}
      tooltipContent={<HoverCard text={hover.text()} />} tooltipPlacement="pointer" tooltipOffset={8}
      crossLineClass={props.kind === "bar" ? "w-full bg-muted/35" : "w-px bg-border"}>
      <Grid y={model().axis.ticks} class="stroke-border" />
      <If when={props.kind === "bar"}>
        <Each of={model().bars} key="index">{bar => <Bar<CategoryRow> value={bar().field} base={stacking() ? "floor" : 0}
          stack={stacking() ? "values" : null} cornerRadii={stacking() ? 0 : 3} inactiveOpacity={0.65} style={{ fill: ink(bar().slot) }} />}</Each>
      </If>
      <If when={props.kind === "line"}>
        <Each of={legend.visible()} key="index">{series => <Line<CategoryRow> y={series().value} curve="natural" dot={model().rows.length === 1}
          style={{ stroke: ink(series().slot), strokeWidth: 2 }} dotClass="size-2 rounded-full" dotStyle={{ backgroundColor: ink(series().slot) }}
          hoverDotClass="size-2 rounded-full border-2 border-background" hoverDotStyle={{ backgroundColor: ink(series().slot) }} />}</Each>
      </If>
      <If when={props.kind === "area"}>
        <Each of={legend.visible()} key="index">{series => <Area<CategoryRow> y1={stacking() ? series().end : series().value} y0={stacking() ? series().start : 0}
          curve="natural" style={{ fill: "none", stroke: ink(series().slot), strokeWidth: 2 }}
          backgroundStyle={{ backgroundImage: `linear-gradient(to ${!stacking() && !model().positive.has(series()) ? "top" : "bottom"}, ${tint(ink(series().slot), 0.6)} 5%, ${tint(ink(series().slot), 0)} 95%)` }}
          hoverDotClass="size-2 rounded-full border-2 border-background" hoverDotStyle={{ backgroundColor: ink(series().slot) }} />}</Each>
      </If>
      <PlotAxis placement="bottom" format={categoryFormat()} labelClass="text-muted-foreground" labelStyle={{ fontSize: 11, paddingTop: 5, maxWidth: 72, numberOfLines: 2 }} />
    </Plot>
  </Plane>;
}

function ScatterChart(props: Source) {
  const all = computed(() => props.keys.map((key, slot) => ({ key, slot })));
  const legend = visibleItems(all);
  const model = computed(() => scatterData(props.chart.data, props.category, all()));
  const points = computed(() => legend.hidden().size ? model().points.filter(point => !legend.hidden().has(point.series)) : model().points);
  const colors = computed<OrdinalScale>(() => ({ type: "ordinal", domain: all().map(item => item.key), range: all().map(item => ink(item.slot)) }));
  const hover = hoverReading(index => {
    const point = points()[index];
    return point ? `${point.series}\n${props.category}: ${point.x}\n${point.series}: ${point.y}` : "";
  });
  return <Plane height={props.chart.height} y={model().y} inset={6}
    legend={<InlineLegend items={all()} hidden={legend.hidden()} toggle={legend.toggle} />}>
    <Plot data={points()} x="x" y="y" xScale={{ type: "linear", domain: model().x.domain }} yScale={{ type: "linear", domain: model().y.domain }}
      colorScale={colors()} class="focus-visible:outline-2 focus-visible:outline-ring" style={{ flex: 1 }}
      accessibilityLabel={`Scatter chart, ${legend.visible().map(item => item.key).join(", ")} by ${props.category}`}
      accessibilityValue={hover.text() ? { text: hover.text() } : null} onHoverChange={hover.change}
      tooltipContent={<HoverCard text={hover.text()} />} tooltipPlacement="pointer" tooltipOffset={8}>
      <Grid x={model().x.ticks} y={model().y.ticks} class="stroke-border" />
      <Dot<ScatterPoint> value="y" color="series" r={4} hitRadius={26} inactiveOpacity={0.6} class="stroke-background stroke-1" hoverDotClass="rounded-full outline-2 outline-ring" />
      <PlotAxis placement="bottom" tickValues={model().x.ticks} format={plotLabel} labelClass="text-muted-foreground" labelStyle={{ fontSize: 11, paddingTop: 5 }} />
    </Plot>
  </Plane>;
}

function PolarChart(props: Source) {
  const width = signal(0);
  const expanded = signal(false);
  const pointed = signal<string | null>(null);
  const wide = computed(() => width() >= 400);
  const size = computed(() => Math.min(300, wide() ? (width() - 20) / 2 : width()) || 150);
  const all = computed(() => slices(props.chart.data, props.category, props.keys[0] ?? ""));
  const drawable = computed(() => all().filter(slice => slice.value > 0));
  const legend = visibleItems(drawable);
  const rows = legend.visible;
  const total = computed(() => rows().reduce((sum, row) => sum + row.value, 0));
  const value = (slice: Slice) => {
    if (props.chart.format !== "percent") return String(slice.value);
    if (slice.value <= 0) return "Not plotted";
    if (legend.hidden().has(slice.key)) return "Hidden";
    return `${(slice.value / total() * 100).toFixed(1)}%`;
  };
  const hover = hoverReading(index => {
    const slice = rows()[index];
    return slice ? `${slice.key}: ${value(slice)}` : "";
  });
  const active = computed(() => {
    const i = hover.row();
    return i === null ? pointed() : rows()[i]?.key ?? pointed();
  });
  const colors = computed<OrdinalScale>(() => {
    const key = pointed();
    const dim = key !== null && rows().some(slice => slice.key === key);
    return { type: "ordinal", domain: all().map(item => String(item.slot)), range: all().map(item => dim && key !== item.key ? tint(ink(item.slot), 0.4) : ink(item.slot)) };
  });
  const listed = computed(() => wide() || expanded() ? all() : all().slice(0, 6));
  const donut = computed(() => props.chart.type === "donut");
  return <View onLayout={e => width.set(e.bounds.size.width)} style={{ flexDirection: wide() ? "row" : "column", alignItems: "center", gap: 20, minHeight: wide() ? 296 : undefined }}>
    <View style={{ width: wide() ? undefined : "100%", flex: wide() ? 1 : undefined, alignItems: "center" }}>
      <Plot data={rows()} colorScale={colors()} style={{ width: size(), height: size() }} class="focus-visible:outline-2 focus-visible:outline-ring"
        accessibilityLabel={`${props.chart.type} chart: ${props.keys[0] ?? "value"} by ${props.category}`} accessibilityValue={hover.text() ? { text: hover.text() } : null}
        onHoverChange={hover.change} tooltipContent={<HoverCard text={hover.text()} />} tooltipPlacement="pointer" tooltipOffset={8}>
        <Pie<Slice> value="value" color="slot" outerRadius="90%" innerRadius={donut() ? "22.68%" : 0}
          padAngle={donut() ? Math.PI / 360 : 0} hoverLift={3} hoverDim={0.6} />
        <If when={donut()}><Pie<Slice> value="value" innerRadius="22.68%" outerRadius="81%" padAngle={Math.PI / 360} hoverLift={3} hoverDim={0.6} class="fill-muted" /></If>
      </Plot>
    </View>
    <Scroll scrollable={wide()} style={{ flex: wide() ? 1 : undefined, width: wide() ? undefined : "100%", height: wide() ? Math.min(296, all().length * 32) : undefined }}>
      <Each of={listed()} key="index">{item => <LegendItem item={item()} disabled={item().value <= 0} hidden={legend.hidden().has(item().key)} active={active() === item().key}
        value={value(item())} onPoint={item().value > 0 ? pointed.set : undefined} toggle={legend.toggle} />}</Each>
      <If when={!wide() && all().length > 6}><MoreButton expanded={expanded()} label={expanded() ? "Show less" : "Show more"} onPress={() => expanded.update(open => !open)} /></If>
    </Scroll>
  </View>;
}

export function Chart(props: ChartProps) {
  const category = computed(() => categoryKey(props.data[0], props.x));
  const keys = computed(() => seriesKeys(props.data[0], category(), props.series));
  const cartesian = computed(() => {
    const kind = props.type;
    return kind === "bar" || kind === "area" || kind === "line" ? kind : null;
  });
  return <If when={props.data.length > 0 && category()}>
    <View class={props.class} style={props.style}>
      <If when={cartesian()}>{kind => <CategoryChart chart={props} kind={kind()} category={category()} keys={keys()} />}</If>
      <If when={props.type === "scatter"}><ScatterChart chart={props} category={category()} keys={keys()} /></If>
      <If when={props.type === "pie" || props.type === "donut"}><PolarChart chart={props} category={category()} keys={keys()} /></If>
    </View>
  </If>;
}
