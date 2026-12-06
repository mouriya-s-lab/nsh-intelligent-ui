import { batch, effect, fontScale, signal, Text, token, View, type InputRef } from "nsh";
import { Input as NativeInput } from "nsh/base";
import type { Look } from "./appearance";
import { parseNumber, useField, type Rules } from "./form";

type FieldProps = Look & {
  name?: string;
  label?: string;
  placeholder?: string;
  rules?: Rules;
};

export type InputProps = FieldProps & (
  | { type?: "text"; value: string | number; onChange?: (value: string) => void }
  | { type: "number"; value: string | number | null; onChange?: (value: number | null) => void }
);

export type TextAreaProps = FieldProps & {
  value: string;
  onChange?: (value: string) => void;
  rows?: number;
};

type EditorProps = {
  field: FieldProps & { value: string | number | null };
  text: string;
  rows?: number;
  numeric?: boolean;
  editable: boolean;
  edit: (text: string) => void;
  finish?: () => void;
};

function Editor(props: EditorProps) {
  const field = useField(
    () => props.field.name,
    () => props.field.label,
    () => props.field.rules,
    () => props.field.value,
    () => props.numeric ? props.text : undefined,
  );
  const nativeEdit = signal<string>();
  function change(text: string) {
    const previousText = props.text;
    const previousValue = props.field.value;
    props.edit(text);
    if (!Object.is(previousValue, props.field.value)) field.clear();
    if (text !== previousText && props.text === previousText) {
      nativeEdit.set(text);
      nativeEdit.set(undefined);
    }
  }
  let input: InputRef;
  const description = () => {
    const error = field.error();
    return field.required() ? (error ? `Required. ${error}` : "Required") : error;
  };
  return (
    <View class={props.field.class} style={[{ minWidth: 0, gap: 8 }, props.field.style]}>
      <If when={props.field.label}>
        <Text
          class="text-foreground"
          style={{ fontSize: 14, lineHeight: 20, fontWeight: 560 }}
          focusable={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onPress={() => input.focus()}
        >
          {props.field.label}{field.required() ? " *" : ""}
        </Text>
      </If>
      <NativeInput
        ref={(node) => { input = node; }}
        value={nativeEdit() ?? props.text}
        readonly={!props.editable}
        multiline={props.rows !== undefined}
        keyboardType={props.numeric ? "decimal-pad" : "default"}
        placeholder={props.field.placeholder}
        accessibilityLabel={props.field.label || props.field.placeholder || props.field.name}
        accessibilityDescription={description()}
        accessibilityState={{ invalid: !!field.error() }}
        class="bg-background text-foreground placeholder:text-muted-foreground"
        style={{
          minWidth: 0,
          height: 16 + 20 * fontScale() * (props.rows ?? 1),
          paddingHorizontal: 12,
          paddingVertical: 7,
          borderWidth: 1,
          borderColor: token(field.error() ? "destructive" : "input"),
          borderRadius: 10,
          fontSize: 16,
          lineHeight: 20,
          textAlignVertical: props.rows === undefined ? "center" : "top",
        }}
        focusStyle={{ borderColor: token(field.error() ? "destructive" : "ring") }}
        onChange={({ value }) => change(value)}
        onBlur={() => { props.finish?.(); field.check(); }}
      />
      <If when={field.error()}>
        <View
          role="alert"
          accessible
          accessibilityLabel={field.error()}
          accessibilityLiveRegion="assertive"
          style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}
        >
          <View
            class="border-destructive"
            style={{ width: 14, height: 14, marginTop: 2, borderWidth: 1, borderRadius: 7, alignItems: "center", justifyContent: "center" }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Text class="text-destructive" allowFontScaling={false} style={{ fontSize: 10, lineHeight: 12, fontWeight: 700 }}>!</Text>
          </View>
          <Text class="text-destructive" style={{ flexShrink: 1, fontSize: 13, lineHeight: 18 }}>{field.error()}</Text>
        </View>
      </If>
    </View>
  );
}

export function Input(props: InputProps) {
  const draft = signal<{ text: string; forValue: string | number | null }>();
  const activeDraft = () => {
    const edit = draft();
    return edit && props.type === "number" && Object.is(props.value, edit.forValue) ? edit : undefined;
  };
  effect(() => {
    if (draft() && !activeDraft()) draft.set(undefined);
  });
  function edit(text: string) {
    if (props.type !== "number") {
      props.onChange?.(text);
      return;
    }
    const next = parseNumber(text);
    if (next === undefined) {
      draft.set({ text, forValue: props.value });
      return;
    }
    const change = props.onChange;
    batch(() => {
      draft.set({ text, forValue: next });
      change?.(next);
    });
  }
  return (
    <Editor
      field={props}
      text={activeDraft()?.text ?? String(props.value ?? "")}
      numeric={props.type === "number"}
      editable={props.onChange !== undefined}
      edit={edit}
      finish={() => draft.set(undefined)}
    />
  );
}

export function TextArea(props: TextAreaProps) {
  return (
    <Editor
      field={props}
      text={props.value}
      rows={Math.max(2, Math.min(20, Math.round(props.rows ?? 3)))}
      editable={props.onChange !== undefined}
      edit={(text) => props.onChange?.(text)}
    />
  );
}
