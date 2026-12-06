import { computed, signal, Text, View, type ViewRef } from "nsh";
import {
  Checkbox as NativeCheckbox,
  DatePicker as NativeDatePicker,
  Slider as NativeSlider,
  type CalendarEntry,
} from "nsh/base";
import type { Look } from "./appearance";
import { useField, type Rules } from "./form";

export type CheckboxProps = Look & {
  name?: string;
  checked: boolean;
  label: string;
  lineThrough?: boolean;
  rules?: Rules;
  onChange?: (checked: boolean) => void;
};

export type SliderMark = { value: number; label: string };

export type SliderProps = Look & {
  name?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  label?: string;
  unit?: string;
  marks?: readonly SliderMark[];
  onChange?: (value: number) => void;
};

export type DatePickerProps = Look & {
  name?: string;
  value: string;
  label?: string;
  min?: string;
  max?: string;
  rules?: Rules;
  onChange?: (value: string) => void;
};

function FieldError(props: { message?: string; setRef: (node: ViewRef) => void }) {
  return (
    <If when={props.message}>
      {(message: () => string) => (
        <Text ref={props.setRef} class="mt-1 text-xs text-destructive" role="alert" accessibilityLiveRegion="polite">
          {message()}
        </Text>
      )}
    </If>
  );
}

export function Checkbox(props: CheckboxProps) {
  const field = useField(() => props.name, () => props.label, () => props.rules, () => props.checked);
  const errorRef = signal<ViewRef | null>(null);
  return (
    <View class={props.class} style={props.style} onFocusOut={field.check}>
      <NativeCheckbox
        class="min-h-9 flex-row items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring"
        checked={props.checked}
        invalid={Boolean(field.error())}
        accessibilityLabel={field.required() ? `${props.label}, required` : props.label}
        accessibilityDescribedBy={field.error() ? errorRef() : null}
        indicatorClass="size-5 shrink-0 items-center justify-center rounded border border-input bg-background checked:border-primary checked:bg-primary"
        indicator={<If when={props.checked}><Text class="text-sm font-bold text-primary-foreground">✓</Text></If>}
        onChange={({ checked }) => props.onChange?.(checked)}
      >
        <Text class={props.lineThrough && props.checked ? "shrink text-sm text-muted-foreground line-through" : "shrink text-sm text-foreground"}>
          {props.label}
          <If when={field.required()}><Text class="text-destructive">{" *"}</Text></If>
        </Text>
      </NativeCheckbox>
      <FieldError message={field.error()} setRef={errorRef.set} />
    </View>
  );
}

function decimalPlaces(value: number) {
  const [coefficient, exponent = "0"] = String(value).split("e");
  const point = coefficient.indexOf(".");
  return Math.max(0, (point < 0 ? 0 : coefficient.length - point - 1) - Number(exponent));
}

function sliderGrid(min: number, max: number, step: number) {
  const precision = Math.max(decimalPlaces(min), decimalPlaces(step));
  const at = (index: number) => {
    const value = min + index * step;
    return precision <= 100 ? Number(value.toFixed(precision)) : value;
  };
  return (input: number) => {
    const bounded = Math.min(max, Math.max(min, input));
    const index = Math.round((bounded - min) / step);
    if (!Number.isFinite(index)) return bounded;
    const candidate = at(index);
    return candidate <= max ? candidate : at(Math.max(0, index - 1));
  };
}

const sliderNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export function Slider(props: SliderProps) {
  const field = useField(() => props.name, () => props.label, () => undefined, () => props.value);
  const min = () => Number.isFinite(props.min) ? props.min : 0;
  const max = () => Number.isFinite(props.max) && props.max > min() ? props.max : min() + 100;
  const step = () => props.step !== undefined && Number.isFinite(props.step) && props.step > 0 ? props.step : 1;
  const value = () => Number.isFinite(props.value) ? Math.min(max(), Math.max(min(), props.value)) : min();
  const grid = computed(() => sliderGrid(min(), max(), step()));
  const readout = computed(() => {
    const unit = props.unit ?? "";
    const number = sliderNumber.format(value());
    return /^[$€£¥₹]/.test(unit) ? unit + number : number + unit;
  });
  const marks = computed(() => props.marks?.filter(mark => Number.isFinite(mark.value) && mark.value >= min() && mark.value <= max()));
  return (
    <View class={props.class} style={props.style} onFocusOut={field.check}>
      <If when={props.label || props.unit}>
        <View class="flex-row items-baseline justify-between gap-3">
          <Text class="shrink text-[13px] text-foreground">{props.label ?? ""}</Text>
          <Text class="text-xs font-semibold tabular-nums text-foreground">{readout()}</Text>
        </View>
      </If>
      <View class="relative">
        <View class="absolute inset-x-0 top-2 h-6 rounded-full bg-muted" />
        <NativeSlider
          min={min()}
          max={max()}
          step={step()}
          value={grid()(value())}
          accessibilityLabel={props.label || "Value"}
          accessibilityValue={{ min: min(), max: max(), now: grid()(value()), text: readout() }}
          trackClass="h-10 justify-center px-[9px]"
          indicatorClass="h-6"
          thumbClass="size-[18px] rounded-full bg-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          onChange={({ value: next }) => {
            if (typeof next !== "number") return;
            const snapped = grid()(next);
            if (snapped === props.value) return;
            field.clear();
            props.onChange?.(snapped);
          }}
        />
      </View>
      <If when={marks()?.length}>
        <View class="relative mx-[9px] -mt-0.5 h-[18px]" accessibilityElementsHidden>
          <Each of={marks()} key="index">
            {(mark: () => SliderMark) => {
              const fraction = () => (mark().value - min()) / (max() - min());
              return (
                <View style={{ position: "absolute", top: 0, start: `${fraction() * 100}%`, width: 0, alignItems: fraction() <= 0.02 ? "flex-start" : fraction() >= 0.98 ? "flex-end" : "center" }}>
                  <Text class="text-[11px] text-muted-foreground tabular-nums" style={{ width: "max-content", numberOfLines: 1, marginStart: fraction() <= 0.02 ? -9 : 0, marginEnd: fraction() >= 0.98 ? -9 : 0 }}>
                    {mark().label}
                  </Text>
                </View>
              );
            }}
          </Each>
        </View>
      </If>
    </View>
  );
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function civilDate(text: string | undefined): string | null {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const midnight = `${text}T00:00:00.000Z`;
  return new Date(midnight).toJSON() === midnight ? text : null;
}

function dateText(date: string | null) {
  if (date === null) return "Select a date";
  return `${months[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8))}, ${date.slice(0, 4)}`;
}

function cellLabel(entry: CalendarEntry): string {
  switch (entry.kind) {
    case "previous": return "‹";
    case "next": return "›";
    case "weekday": return weekdays[entry.value];
    case "month":
    case "monthToggle": return months[entry.value - 1];
    case "day":
    case "year":
    case "yearToggle": return String(entry.value);
  }
}

export function DatePicker(props: DatePickerProps) {
  const open = signal(false);
  const errorRef = signal<ViewRef | null>(null);
  const limits = computed(() => {
    const first = civilDate(props.min);
    const last = civilDate(props.max);
    const minYear = first?.slice(0, 4);
    const maxYear = last?.slice(0, 4);
    const start = minYear ?? (maxYear && maxYear < "1900" ? maxYear : "1900");
    const end = maxYear ?? (minYear && minYear > "2100" ? minYear : "2100");
    const before = first ?? `${start}-01-01`;
    const after = last ?? `${end}-12-31`;
    const years: [number, number] = [Number(start), Math.max(Number(start), Number(end)) + 1];
    const description = before > after ? "No dates available" : first || last ? `${dateText(before)} – ${dateText(after)}` : undefined;
    return { matcher: { before, after }, years, description };
  });
  const selectable = (text: string) => {
    const date = civilDate(text);
    const { before, after } = limits().matcher;
    return date !== null && date >= before && date <= after ? date : null;
  };
  const selected = computed(() => selectable(props.value));
  const field = useField(() => props.name, () => props.label, () => props.rules, () => selected() ?? "");
  return (
    <View class={props.class} style={props.style} onFocusOut={() => { if (!open()) field.check(); }}>
      <If when={props.label}>
        <Text class="mb-1 text-[13px] text-foreground">
          {props.label}
          <If when={field.required()}><Text class="text-destructive">{" *"}</Text></If>
        </Text>
      </If>
      <NativeDatePicker
        value={selected()}
        open={open()}
        yearRange={limits().years}
        disabledMatcher={limits().matcher}
        accessibilityLabel={`${props.label || "Date"}${field.required() ? ", required" : ""}`}
        accessibilityState={{ invalid: Boolean(field.error()) }}
        accessibilityDescription={limits().description}
        accessibilityDescribedBy={field.error() ? errorRef() : null}
        dateFormat="%b %-d, %Y"
        previousAccessibilityLabel="Previous"
        nextAccessibilityLabel="Next"
        cleanable
        clearButton={<Text class="text-base text-muted-foreground">×</Text>}
        clearButtonClass="size-9 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:ring-ring"
        clearButtonAccessibilityLabel={props.label ? `Clear ${props.label}` : "Clear date"}
        trigger={
          <View class="min-h-9 flex-1 flex-row items-center justify-between gap-2 rounded-md border border-input bg-background px-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring" classList={{ "border-destructive": Boolean(field.error()) }}>
            <Text class={selected() ? "shrink text-sm text-foreground" : "shrink text-sm text-muted-foreground"}>
              {dateText(selected())}
            </Text>
            <Text class="text-xs text-muted-foreground" accessibilityElementsHidden>▾</Text>
          </View>
        }
        offset={4}
        popupClass="max-w-full rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-md"
        backdropClass="bg-black/40"
        calendarClass="w-64 max-w-full gap-2"
        headerClass="flex-row items-center justify-between gap-1"
        rowClass="flex-row justify-between"
        itemClass="h-8 min-w-8 items-center justify-center rounded-md text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring selected:bg-primary selected:text-primary-foreground data-outside:text-muted-foreground disabled:opacity-40"
        renderItem={entry => <Text class={entry.today ? "font-semibold" : ""}>{cellLabel(entry)}</Text>}
        footer={<If when={limits().description}>{(text: () => string) => <Text class="mt-2 text-xs text-muted-foreground">{text()}</Text>}</If>}
        onOpenChange={({ open: next, reason }) => {
          if (reason === "select") return;
          open.set(next);
          if (!next && (reason === "pressOutside" || reason === "backdropPress")) field.check();
        }}
        onChange={({ value }) => {
          if (value === null) props.onChange?.("");
          else if (typeof value === "string" && selectable(value)) props.onChange?.(value === selected() ? "" : value);
        }}
      />
      <FieldError message={field.error()} setRef={errorRef.set} />
    </View>
  );
}
