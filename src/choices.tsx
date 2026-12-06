import { computed, platform, Scroll, signal, Text, View, type JSX, type ViewRef } from "nsh";
import { Radio, RadioGroup as NativeRadioGroup, Select as NativeSelect } from "nsh/base";
import type { Look } from "./appearance";
import { useField, type Rules } from "./form";

export type ChoiceOption = string | { value: string; label: string };
export type RadioOption = string | { value: string; label: string; description?: string };

type ControlledChoice = Look & {
  name?: string;
  accessibilityLabel?: string;
  value: string;
  onChange?: (next: string) => void;
};

type ValidatedChoice = ControlledChoice & { label?: string; rules?: Rules };

export type SelectProps = ValidatedChoice & {
  options: readonly ChoiceOption[];
  placeholder?: string;
};

export type RadioGroupProps = ValidatedChoice & {
  options: readonly RadioOption[];
  variant?: "list" | "pills" | "cards";
};

export type SegmentedControlProps = ControlledChoice & {
  options: readonly ChoiceOption[];
  block?: boolean;
};

function optionValue(option: ChoiceOption) {
  return typeof option === "string" ? option : option.value;
}

function optionLabel(option: ChoiceOption) {
  return typeof option === "string" ? option : option.label;
}

function optionDescription(option: RadioOption) {
  return typeof option === "string" ? undefined : option.description;
}

function selectedRadioValue(props: RadioGroupProps | SegmentedControlProps) {
  const value = props.value;
  return value !== "" && props.options.some((option) => optionValue(option) === value) ? value : "";
}

function useChoice(props: ValidatedChoice, value: () => string) {
  const field = useField(() => props.name, () => props.label, () => props.rules, value);
  const errorNode = signal<ViewRef | null>(null);
  function accessibleName(fallback?: string) {
    const label = props.accessibilityLabel || props.label || props.name || fallback;
    return field.required() ? (label ? `${label}, required` : "Required") : label;
  }
  return { field, errorNode, accessibleName };
}

function ChoiceField(props: Look & {
  label?: string;
  required: boolean;
  error?: string;
  errorRef: (node: ViewRef) => void;
  onFocusOut: () => void;
  children?: JSX.Element;
}) {
  return (
    <View class={`min-w-0 flex-col gap-2 ${props.class ?? ""}`} style={props.style} onFocusOut={props.onFocusOut}>
      <If when={props.label}>
        <Text class="text-sm font-medium text-foreground" accessibilityElementsHidden>
          {props.label}{props.required ? " *" : ""}
        </Text>
      </If>
      {props.children}
      <If when={props.error}>
        {(message) => (
          <Text ref={(node) => props.errorRef(node)} role="alert" accessibilityLiveRegion="polite" class="text-[13px] text-destructive">
            {message()}
          </Text>
        )}
      </If>
    </View>
  );
}

export function Select(props: SelectProps) {
  const items = computed(() => props.options.map((option) => ({ value: optionValue(option), title: optionLabel(option) })));
  const selected = computed(() => {
    const value = props.value;
    return value === "" ? undefined : items().find((item) => item.value === value);
  });
  const choice = useChoice(props, () => selected()?.value ?? "");
  const placeholder = () => props.placeholder ?? "Choose…";
  return (
    <ChoiceField
      label={props.label}
      required={choice.field.required()}
      error={choice.field.error()}
      errorRef={choice.errorNode.set}
      onFocusOut={choice.field.check}
      class={props.class}
      style={props.style}
    >
      <NativeSelect
        class="min-w-0 max-w-full self-stretch"
        items={items()}
        value={selected()?.value ?? null}
        placeholder={placeholder()}
        accessibilityLabel={choice.accessibleName(placeholder())}
        accessibilityState={{ invalid: !!choice.field.error() }}
        accessibilityDescribedBy={choice.field.error() ? choice.errorNode() : null}
        onChange={({ value }) => { if (value) props.onChange?.(value); }}
        popupClass="max-w-full rounded-xl border border-border bg-popover p-1 shadow-md"
        backdropClass="bg-black/30"
        itemClass="group min-w-0 rounded-lg px-3 py-2 focus:bg-accent selected:bg-muted"
        renderItem={(item) => (
          <View class="min-w-0 flex-row items-center gap-2">
            <Text class="min-w-0 flex-1 line-clamp-1 text-sm text-popover-foreground">{item.title}</Text>
            <Text accessibilityElementsHidden class="shrink-0 text-sm text-popover-foreground opacity-0 group-selected:opacity-100">✓</Text>
          </View>
        )}
        trigger={platform.idiom === "terminal" ? undefined : (
          <View
            class={`min-w-0 max-w-full flex-row items-center gap-2 rounded-lg border bg-background px-3 py-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring ${choice.field.error() ? "border-destructive" : "border-input"}`}
            accessibilityState={{ invalid: !!choice.field.error() }}
          >
            <Text class={`min-w-0 flex-1 line-clamp-1 text-sm ${selected() ? "text-foreground" : "text-muted-foreground"}`}>
              {selected()?.title ?? placeholder()}
            </Text>
            <Text accessibilityElementsHidden class="shrink-0 text-muted-foreground">▾</Text>
          </View>
        )}
      />
    </ChoiceField>
  );
}

const radioLayouts = {
  list: {
    track: "flex-col gap-0.5",
    radio: "min-h-7 flex-row items-center gap-2 rounded-md",
    title: "text-foreground",
    description: "text-muted-foreground",
  },
  pills: {
    track: "flex-row flex-wrap gap-2",
    radio: "min-h-[42px] max-w-full flex-row items-center justify-center rounded-full border border-border px-4 py-2 hover:bg-muted checked:bg-foreground checked:border-foreground",
    title: "text-foreground group-checked:text-background",
    description: "text-muted-foreground group-checked:text-background",
  },
  cards: {
    track: "flex-row flex-wrap items-stretch gap-2",
    radio: "basis-[200px] grow shrink max-w-full flex-row items-center rounded-xl border border-border bg-card px-4 py-3 hover:bg-muted checked:bg-muted checked:border-foreground",
    title: "font-medium text-card-foreground",
    description: "text-muted-foreground",
  },
};

export function RadioGroup(props: RadioGroupProps) {
  const choice = useChoice(props, () => selectedRadioValue(props));
  const layout = () => radioLayouts[props.variant ?? "list"];
  return (
    <ChoiceField
      label={props.label}
      required={choice.field.required()}
      error={choice.field.error()}
      errorRef={choice.errorNode.set}
      onFocusOut={choice.field.check}
      class={props.class}
      style={props.style}
    >
      <NativeRadioGroup
        class={`min-w-0 ${layout().track}`}
        accessibilityLabel={choice.accessibleName()}
        accessibilityState={{ invalid: !!choice.field.error() }}
        accessibilityDescribedBy={choice.field.error() ? choice.errorNode() : null}
      >
        <Each of={props.options} key="index">
          {(option) => (
            <Radio
              checked={props.value === optionValue(option())}
              accessibilityLabel={optionLabel(option())}
              accessibilityDescription={optionDescription(option())}
              class={`group min-w-0 focus-visible:ring-2 focus-visible:ring-ring ${layout().radio}`}
              onChange={() => props.onChange?.(optionValue(option()))}
            >
              <If when={platform.idiom !== "terminal" && (props.variant ?? "list") === "list"}>
                <View accessibilityElementsHidden class="size-[17px] shrink-0 items-center justify-center rounded-full border border-muted-foreground group-checked:border-foreground">
                  <View class="size-2 rounded-full group-checked:bg-foreground" />
                </View>
              </If>
              <View class="min-w-0 shrink flex-col">
                <Text class={`text-[15px] ${layout().title}`}>{optionLabel(option())}</Text>
                <If when={optionDescription(option())}>
                  {(description) => <Text class={`text-sm ${layout().description}`}>{description()}</Text>}
                </If>
              </View>
            </Radio>
          )}
        </Each>
      </NativeRadioGroup>
    </ChoiceField>
  );
}

export function SegmentedControl(props: SegmentedControlProps) {
  useField(() => props.name, () => undefined, () => undefined, () => selectedRadioValue(props));
  return (
    <Scroll
      horizontal
      scrollbar={false}
      class={`min-w-0 max-w-full rounded-full bg-muted ${props.block ? "w-full self-stretch" : "w-fit self-start"} ${props.class ?? ""}`}
      contentClass={props.block ? "flex-row grow" : "flex-row"}
      style={props.style}
    >
      <NativeRadioGroup
        axis="horizontal"
        accessibilityLabel={props.accessibilityLabel ?? props.name}
        class={`flex-row items-center gap-0.5 p-[3px] ${props.block ? "grow" : ""}`}
      >
        <Each of={props.options} key="index">
          {(option) => (
            <Radio
              checked={props.value === optionValue(option())}
              class={`group shrink-0 items-center justify-center rounded-full px-3 py-1.5 focus-visible:ring-2 focus-visible:ring-ring checked:bg-background checked:shadow-sm ${props.block ? "grow" : ""}`}
              onChange={() => props.onChange?.(optionValue(option()))}
            >
              <Text class="line-clamp-1 text-[13px] text-muted-foreground group-checked:font-medium group-checked:text-foreground">
                {optionLabel(option())}
              </Text>
            </Radio>
          )}
        </Each>
      </NativeRadioGroup>
    </Scroll>
  );
}
