import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
} from "react";

type Settled = { value: string; onSettle: (value: string) => void };

/** An input that gives its value when the edit is over: on Enter, on leaving it or on letting a
 * slider go. What is not valid goes back to the last value. */
export function SettledInput({
  value,
  onSettle,
  ...input
}: Settled & Omit<ComponentProps<"input">, "value" | "onChange">) {
  return (
    <input {...input} {...useSettled<HTMLInputElement>({ value, onSettle })} />
  );
}

export function SettledTextarea({
  value,
  onSettle,
  ...textarea
}: Settled & Omit<ComponentProps<"textarea">, "value" | "onChange">) {
  return (
    <textarea
      {...textarea}
      {...useSettled<HTMLTextAreaElement>({ value, onSettle })}
    />
  );
}

function useSettled<Field extends HTMLInputElement | HTMLTextAreaElement>({
  value,
  onSettle,
}: Settled) {
  const ref = useRef<Field>(null);
  const [typed, setTyped] = useState<{ over: string; text: string } | null>(
    null,
  );

  useEffect(() => {
    const field = ref.current;
    const settle = () => {
      if (!field?.validity.valid) {
        setTyped(null);
      } else if (field.value !== value) {
        onSettle(field.value);
      }
    };
    field?.addEventListener("change", settle);
    return () => field?.removeEventListener("change", settle);
  }, [value, onSettle]);

  return {
    ref,
    value: typed?.over === value ? typed.text : value,
    onChange: (event: ChangeEvent<Field>) =>
      setTyped({ over: value, text: event.target.value }),
  };
}
