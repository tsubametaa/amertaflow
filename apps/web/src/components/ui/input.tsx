"use client";

import {
  useId,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion, useReducedMotionConfig } from "motion/react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { cn } from "#/lib/utils";

const noSubscribe = () => () => {};
/** Reduced motion, read only after hydration so the server and the first client render match. */
function useReduce() {
  const reducedByConfig = useReducedMotionConfig();
  const prefers = Boolean(useReducedMotion() || reducedByConfig);
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return hydrated && prefers;
}

type InputSize = "sm" | "md" | "lg" | "xl";
type InputVariant = "outline" | "filled";
type InputValidation = "none" | "error" | "success";

interface InputProps extends Omit<ComponentProps<"input">, "size" | "prefix"> {
  label?: ReactNode;
  /** Helper text under the field. An error message takes its place. */
  hint?: ReactNode;
  /** Error message under the field. Setting it turns the field red. */
  error?: ReactNode;
  /** Mark the field without a message. `error` wins over this. */
  validation?: InputValidation;
  /** Outline: surface with a 1px border. Filled: a grey well that turns white on focus. */
  variant?: InputVariant;
  size?: InputSize;
  leadingIcon?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  trailing?: ReactNode;
  clearable?: boolean;
  onClear?: () => void;
  onValueChange?: (value: string) => void;
  /** Class for the wrapper that holds the label, the field and the message. */
  className?: string;
}

const spring = { type: "spring", stiffness: 520, damping: 34 } as const;

const SIZES: Record<InputSize, { field: string; text: string; icon: string; status: number }> = {
  sm: { field: "h-8 gap-2 px-2.5", text: "text-[13px] leading-5", icon: "[&_svg]:size-4", status: 16 },
  md: { field: "h-9 gap-2 px-3", text: "text-sm leading-5", icon: "[&_svg]:size-4", status: 16 },
  lg: { field: "h-10 gap-2 px-3", text: "text-[15px] leading-[22px]", icon: "[&_svg]:size-5", status: 20 },
  xl: { field: "h-12 gap-2 px-4", text: "text-base leading-6", icon: "[&_svg]:size-5", status: 20 },
};

function Input({
  label,
  hint,
  error,
  validation = "none",
  variant = "outline",
  size = "xl",
  leadingIcon,
  prefix,
  suffix,
  trailing,
  clearable = false,
  onClear,
  onValueChange,
  className,
  id,
  ref,
  value,
  defaultValue,
  onChange,
  disabled,
  readOnly,
  "aria-describedby": describedBy,
  ...rest
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-message`;
  const okId = `${inputId}-ok`;
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inner.current as HTMLInputElement, []);
  const [own, setOwn] = useState(String(defaultValue ?? ""));
  const current = value !== undefined ? String(value) : own;
  const reduce = useReduce();

  const state: InputValidation = error ? "error" : validation;
  const message = error || hint;
  const s = SIZES[size];
  const interactive = !disabled && !readOnly;
  const showClear = clearable && interactive && current.length > 0;
  const pop = reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 };

  const clear = () => {
    if (value === undefined) setOwn("");
    onValueChange?.("");
    onClear?.();
    inner.current?.focus();
  };

  const filled = variant === "filled" && !readOnly;
  const fill = readOnly
    ? "bg-muted"
    : filled
      ? `bg-muted focus-within:bg-card ${disabled ? "" : "hover:not-focus-within:bg-accent"}`
      : `bg-card ${disabled ? "" : "hover:not-focus-within:bg-muted/50"}`;

  return (
    <div className={cn("flex w-full flex-col", className)}>
      {label ? (
        <label
          htmlFor={inputId}
          className={cn(
            "mb-2 w-fit font-medium text-foreground",
            size === "sm" ? "text-[13px] leading-5" : "text-sm leading-5",
          )}
        >
          {label}
        </label>
      ) : null}

      <div
        className={cn(
          "flex items-center rounded-md border transition-[background-color,border-color,box-shadow] duration-150",
          s.field,
          fill,
          state === "error"
            ? "border-destructive has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-destructive/20"
            : "border-input has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50",
          disabled ? "cursor-not-allowed opacity-50" : "cursor-text",
        )}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !disabled) {
            event.preventDefault();
            inner.current?.focus();
          }
        }}
      >
        {leadingIcon ? (
          <span className={cn("pointer-events-none flex shrink-0 text-muted-foreground", s.icon)}>
            {leadingIcon}
          </span>
        ) : null}
        {prefix ? (
          <span className={cn("pointer-events-none shrink-0 text-muted-foreground", s.text)}>
            {prefix}
          </span>
        ) : null}

        <input
          ref={inner}
          id={inputId}
          value={current}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={state === "error" || undefined}
          aria-describedby={
            [
              describedBy,
              message ? msgId : undefined,
              state === "success" ? okId : undefined,
            ]
              .filter(Boolean)
              .join(" ") || undefined
          }
          onChange={(event) => {
            if (value === undefined) setOwn(event.target.value);
            onChange?.(event);
            onValueChange?.(event.target.value);
          }}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed",
            s.text,
          )}
          spellCheck={rest.type === "email" || rest.type === "url" ? false : undefined}
          {...rest}
        />

        {suffix ? (
          <span className={cn("pointer-events-none shrink-0 text-muted-foreground", s.text)}>
            {suffix}
          </span>
        ) : null}

        <AnimatePresence initial={false} mode="popLayout">
          {showClear ? (
            <motion.button
              key="clear"
              type="button"
              aria-label="Hapus isian"
              onClick={clear}
              initial={pop}
              animate={{ opacity: 1, scale: 1 }}
              exit={pop}
              transition={spring}
              className="-me-4 grid size-12 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <X size={16} strokeWidth={1.5} />
            </motion.button>
          ) : null}
          {state !== "none" ? (
            <motion.span
              key={state}
              aria-hidden="true"
              initial={pop}
              animate={{ opacity: 1, scale: 1 }}
              exit={pop}
              transition={spring}
              className={cn(
                "pointer-events-none flex shrink-0",
                state === "error" ? "text-destructive" : "text-success",
              )}
            >
              {state === "error" ? (
                <CircleAlert size={s.status} strokeWidth={1.5} />
              ) : (
                <CircleCheck size={s.status} strokeWidth={1.5} />
              )}
            </motion.span>
          ) : null}
        </AnimatePresence>

        {trailing ? <span className="flex shrink-0 items-center">{trailing}</span> : null}
      </div>

      <AnimatePresence initial={false}>
        {message ? (
          <motion.div
            key="message"
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={spring}
            className="overflow-hidden"
          >
            <p
              id={msgId}
              className={cn(
                "pt-2",
                size === "sm" ? "text-xs leading-4" : "text-[13px] leading-5",
                state === "error" ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {message}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {state === "success" ? (
        <span id={okId} className="sr-only">
          Isian valid
        </span>
      ) : null}
      <span className="sr-only" role="status" aria-live="polite">
        {state === "error" ? error : null}
      </span>
    </div>
  );
}

export { Input };
