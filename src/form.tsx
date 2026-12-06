import { batch, cleanup, computed, context, signal, View } from "nsh";
import type { JSX, ViewStyle } from "nsh";
import type { Look } from "./appearance";

export type Rules = {
  required?: boolean;
  email?: boolean;
  url?: boolean;
  numeric?: boolean;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
};

export type FieldValue = string | number | boolean | null;

export type FormProps = Look & {
  children: JSX.Element;
  onSubmit?: (values: Record<string, FieldValue>) => void;
};

type Feedback = {
  error: () => string | undefined;
  required: () => boolean;
  check: () => void;
  clear: () => void;
};

type Field = {
  key: () => string | undefined;
  value: () => FieldValue;
  validate: () => boolean;
};

type Submit = (send: () => void) => void;

type FormScope = {
  register: (field: Field) => void;
  submit: Submit;
};

const Scope = context<FormScope | undefined>(undefined);
const layout: ViewStyle = { flexDirection: "column", minWidth: 0, gap: 24 };
const emailAddress = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const groupedNumber = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d*)?(?:[eE][+-]?\d+)?$/;
const numberError = "Must be a number";
const outside: Feedback = {
  error: () => undefined,
  required: () => false,
  check() {},
  clear() {},
};

export function parseNumber(text: string): number | null | undefined {
  let literal = text.trim();
  if (literal === "") return null;
  if (literal.includes(",")) {
    if (!groupedNumber.test(literal)) return undefined;
    literal = literal.replace(/,/g, "");
  }
  const value = Number(literal);
  return Number.isFinite(value) ? value : undefined;
}

function firstError(value: FieldValue, rules: Rules): string | undefined {
  if (value === null || value === "" || value === false) {
    return rules.required ? "This field is required" : undefined;
  }

  let numeric: number | undefined;
  for (const key of Object.keys(rules)) {
    switch (key) {
      case "email":
        if (rules.email && (typeof value !== "string" || !emailAddress.test(value))) return "Please enter a valid email";
        break;
      case "url":
        if (rules.url && (typeof value !== "string" || !URL.canParse(value))) return "Please enter a valid URL";
        break;
      case "numeric":
      case "min":
      case "max": {
        const limit = rules[key];
        if (limit === false || limit === undefined) break;
        numeric ??= typeof value === "number" ? value : typeof value === "string" ? parseNumber(value) ?? NaN : NaN;
        if (key === "numeric" && !Number.isFinite(numeric)) return numberError;
        if (typeof limit === "number" && !Number.isNaN(numeric)) {
          if (key === "min" && !(numeric >= limit)) return `Must be at least ${limit}`;
          if (key === "max" && !(numeric <= limit)) return `Must be no more than ${limit}`;
        }
        break;
      }
      case "minLength":
        if (typeof value === "string" && rules.minLength !== undefined && !(value.length >= rules.minLength)) {
          return `Must be at least ${rules.minLength} characters`;
        }
        break;
      case "maxLength":
        if (typeof value === "string" && rules.maxLength !== undefined && !(value.length <= rules.maxLength)) {
          return `Must be no more than ${rules.maxLength} characters`;
        }
        break;
      case "pattern": {
        if (typeof value !== "string" || rules.pattern === undefined) break;
        let pattern: RegExp;
        try {
          pattern = new RegExp(rules.pattern);
        } catch {
          break;
        }
        if (!pattern.test(value)) return "Invalid format";
        break;
      }
    }
  }
}

export function useField(
  name: () => string | undefined,
  label: () => string | undefined,
  rules: () => Rules | undefined,
  value: () => FieldValue,
  numericText?: () => string | undefined,
): Feedback {
  const scope = Scope();
  if (!scope) return outside;

  const showingError = signal(false);
  const problem = computed(() => {
    const active = rules();
    const text = numericText?.();
    if (text !== undefined) {
      const parsed = parseNumber(text);
      if (parsed === undefined) return numberError;
      if (parsed === null) return active && firstError(null, active);
    }
    return active && firstError(value(), active);
  });
  function validate() {
    const valid = problem() === undefined;
    showingError.set(!valid);
    return valid;
  }
  scope.register({ key: () => name() || label(), value, validate });
  return {
    error: () => showingError() ? problem() : undefined,
    required: () => rules()?.required === true,
    check: validate,
    clear: () => showingError.set(false),
  };
}

export function useFormSubmit(): Submit {
  return Scope()?.submit ?? ((send) => send());
}

export function Form(props: FormProps): JSX.Element {
  const fields = new Map<Field, string>();
  let nextId = 0;
  const scope: FormScope = {
    register(field) {
      fields.set(field, `:nsh-field-${++nextId}:`);
      cleanup(() => { fields.delete(field); });
    },
    submit(send) {
      const onSubmit = props.onSubmit;
      const values: Record<string, FieldValue> = Object.create(null);
      const valid = batch(() => {
        let allValid = true;
        for (const [field, fallback] of fields) {
          if (!field.validate()) allValid = false;
          values[field.key() || fallback] = field.value();
        }
        return allValid;
      });
      if (!valid) return;
      send();
      onSubmit?.(values);
    },
  };
  return (
    <Scope.Provider value={scope}>
      <View role="group" class={props.class} style={[layout, props.style]}>{props.children}</View>
    </Scope.Provider>
  );
}
