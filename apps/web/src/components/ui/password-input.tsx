"use client";

import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion, useReducedMotionConfig } from "motion/react";
import { Eye, EyeOff, Lock, Minus } from "lucide-react";
import { cn } from "#/lib/utils";

const noSubscribe = () => () => {};
/** Reduced motion, read only after hydration so the server and the first client render match. */
function useReduce() {
  const reducedByConfig = useReducedMotionConfig();
  const prefers = Boolean(useReducedMotion() || reducedByConfig);
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return hydrated && prefers;
}

type PasswordStrength = "empty" | "weak" | "fair" | "good" | "strong";
interface PasswordRule { label: string; test: (value: string) => boolean }

interface PasswordInputProps
  extends Omit<ComponentProps<"input">, "type" | "size" | "value" | "defaultValue"> {
  label?: ReactNode;
  /** Helper text under the field. An error message takes its place. */
  hint?: ReactNode;
  /** Error message under the field. Setting it turns the field red. */
  error?: ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Live rules under the meter. */
  rules?: PasswordRule[];
  /** Show the 4-step meter and the rules. Turn it off on a sign-in form. */
  meter?: boolean;
  /** Called whenever the strength level changes. */
  onStrengthChange?: (strength: PasswordStrength) => void;
  defaultVisible?: boolean;
  /** Class for the wrapper that holds the label, the field, the meter and the rules. */
  className?: string;
}

const spring = { type: "spring", stiffness: 520, damping: 34 } as const;

const COMMON = [
  "password", "123456", "12345678", "qwerty", "letmein", "welcome", "iloveyou",
  "admin", "monkey", "dragon", "abc123", "111111", "football", "baseball",
  "sunshine", "princess",
];

const DEFAULT_PASSWORD_RULES: PasswordRule[] = [
  { label: "Minimal 12 karakter", test: (v) => v.length >= 12 },
  { label: "Satu angka atau simbol", test: (v) => /[\d\W_]/.test(v) },
  {
    label: "Bukan kata sandi umum",
    test: (v) => {
      const s = v.toLowerCase();
      return v.length >= 8 && !COMMON.some((c) => s.includes(c)) && !/^(.)\1+$/.test(s);
    },
  },
];

const LEVEL: Record<PasswordStrength, { label: string; steps: number; bar: string; text: string }> = {
  empty: { label: "", steps: 0, bar: "", text: "text-muted-foreground" },
  weak: { label: "Lemah", steps: 1, bar: "bg-destructive", text: "text-destructive" },
  fair: { label: "Cukup", steps: 2, bar: "bg-warning", text: "text-warning" },
  good: { label: "Baik", steps: 3, bar: "bg-success", text: "text-success" },
  strong: { label: "Kuat", steps: 4, bar: "bg-success", text: "text-success" },
};

/** Every rule met and 14+ characters is Strong; every rule met is Good; two is Fair; fewer is Weak. */
function strengthOf(value: string, passed: number, total: number): PasswordStrength {
  if (!value) return "empty";
  if (passed >= total) return value.length >= 14 ? "strong" : "good";
  if (passed >= total - 1 && total > 1) return "fair";
  return "weak";
}

function Check({ reduce }: { reduce: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <motion.path d="M20 6 9 17l-5-5" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.22, ease: "easeOut" }} />
    </svg>
  );
}

/** A key that stays unique when two entries share a name. */
const keyAt = (ids: string[], i: number) =>
  `${ids[i]}\u0000${ids.slice(0, i).filter((x) => x === ids[i]).length}`;

function PasswordInput({
  label, hint, error, value, defaultValue, onValueChange,
  rules = DEFAULT_PASSWORD_RULES, meter = true, onStrengthChange,
  defaultVisible = false, className, id, ref, disabled, onChange,
  placeholder = "Buat kata sandi", autoComplete, "aria-describedby": describedBy,
  ...rest
}: PasswordInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-message`;
  const meterId = `${inputId}-meter`;
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inner.current as HTMLInputElement, []);
  const reduce = useReduce();
  const [own, setOwn] = useState(defaultValue ?? "");
  const current = value ?? own;
  const [visible, setVisible] = useState(defaultVisible);

  const results = rules.map((r) => current.length > 0 && r.test(current));
  const strength = strengthOf(current, results.filter(Boolean).length, rules.length);
  const level = LEVEL[strength];
  const ticks = results.map((r) => (r ? "1" : "0")).join("");
  const [ruleNote, setRuleNote] = useState({ ticks, text: "" });
  if (ruleNote.ticks !== ticks) {
    const flipped = current ? rules.filter((_, i) => (ruleNote.ticks[i] === "1") !== results[i]) : [];
    setRuleNote({
      ticks,
      text: flipped
        .map((r) => `${r.label}, ${results[rules.indexOf(r)] ? "terpenuhi" : "belum terpenuhi"}`)
        .join(". "),
    });
  }
  const report = useRef(onStrengthChange);
  useEffect(() => {
    report.current = onStrengthChange;
  });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    report.current?.(strength);
  }, [strength]);

  const invalid = Boolean(error);
  const message = error || hint;
  const swap = reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 };

  return (
    <div className={cn("flex w-full flex-col", className)}>
      {label ? (
        <label htmlFor={inputId} className="mb-2 w-fit text-sm leading-5 font-medium text-foreground">
          {label}
        </label>
      ) : null}

      <div
        className={cn(
          "flex h-12 items-center gap-2 rounded-md border bg-card px-4 transition-[background-color,border-color,box-shadow] duration-150",
          invalid
            ? "border-destructive has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-destructive/20"
            : "border-input has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50",
          disabled ? "cursor-not-allowed opacity-50" : "cursor-text hover:not-focus-within:bg-muted/50",
        )}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !disabled) {
            event.preventDefault();
            inner.current?.focus();
          }
        }}
      >
        <Lock size={20} strokeWidth={1.5} aria-hidden="true" className="pointer-events-none shrink-0 text-muted-foreground" />
        <input
          ref={inner}
          id={inputId}
          type={visible ? "text" : "password"}
          value={current}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete={autoComplete ?? (meter ? "new-password" : "current-password")}
          spellCheck={false}
          autoCapitalize="off"
          aria-invalid={invalid || undefined}
          aria-describedby={[describedBy, meter ? meterId : undefined, message ? msgId : undefined].filter(Boolean).join(" ") || undefined}
          onChange={(event) => {
            if (value === undefined) setOwn(event.target.value);
            onChange?.(event);
            onValueChange?.(event.target.value);
          }}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent text-base leading-6 text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed",
            visible || !current ? "" : "tracking-[0.12em]",
          )}
          {...rest}
        />
        <button
          type="button"
          disabled={disabled}
          aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          aria-pressed={visible}
          aria-controls={inputId}
          onClick={() => setVisible((v) => !v)}
          className="-me-4 grid size-12 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={visible ? "hide" : "show"} initial={swap} animate={{ opacity: 1, scale: 1 }} exit={swap} transition={spring} className="flex">
              {visible ? <EyeOff size={20} strokeWidth={1.5} /> : <Eye size={20} strokeWidth={1.5} />}
            </motion.span>
          </AnimatePresence>
        </button>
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
            <p id={msgId} className={cn("pt-2 text-[13px] leading-5", invalid ? "text-destructive" : "text-muted-foreground")}>
              {message}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {meter ? (
        <div id={meterId} className="mt-4 flex flex-col">
          <div className="grid grid-cols-4 gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="relative h-1 overflow-hidden rounded-full bg-muted">
                <motion.span
                  initial={false}
                  animate={{ scaleX: i < level.steps ? 1 : 0 }}
                  transition={reduce ? { duration: 0 } : { ...spring, delay: i < level.steps ? i * 0.04 : 0 }}
                  className={cn("absolute inset-0 origin-left rounded-full", level.bar)}
                />
              </span>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between gap-4 text-xs leading-4">
            <span aria-hidden="true" className="text-muted-foreground">Kekuatan kata sandi</span>
            <span aria-live="polite" className={cn("font-medium", level.text)}>
              <span className="sr-only">Kekuatan kata sandi: </span>
              {level.label || <Minus size={16} strokeWidth={1.5} aria-label="Belum ada" />}
            </span>
          </div>
          <ul className="mt-2 flex flex-col gap-2">
            {rules.map((r, i) => (
              <li
                key={keyAt(rules.map((x) => x.label), i)}
                className={cn("flex items-center gap-2 text-xs leading-4 transition-colors", results[i] ? "text-foreground" : "text-muted-foreground")}
              >
                <span className={cn("flex size-4 shrink-0", results[i] ? "text-success" : "text-muted-foreground")}>
                  {results[i] ? <Check reduce={reduce} /> : <Minus size={16} strokeWidth={1.5} aria-hidden="true" />}
                </span>
                <span>
                  {r.label}
                  <span className="sr-only">{results[i] ? ", terpenuhi" : ", belum terpenuhi"}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {meter ? (
        <span role="status" aria-live="polite" className="sr-only">
          {ruleNote.text}
        </span>
      ) : null}
    </div>
  );
}

export { PasswordInput };
