"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BellOff,
  ChefHat,
  Check,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
} from "lucide-react";

import {
  buttonStyles,
  chipActiveClass,
  chipClass,
  chipIdleClass,
  eyebrowClass,
  focusRing,
  panelClass,
} from "@/components/ui/styles";
import { useI18n } from "@/components/i18n-provider";
import type { RecipeDetail } from "@/db/recipes";
import { cn } from "@/lib/format";
import { imageUrl } from "@/lib/images";
import {
  MAX_SCALE,
  MIN_SCALE,
  SCALE_PRESETS,
  formatIngredientAmount,
  formatServings,
  sanitizeScale,
} from "@/lib/scaling";
import { findIngredientMentions } from "@/lib/step-ingredients";
import { findTimers, formatTimerClock } from "@/lib/timers";
import { convertTemperaturesInText } from "@/lib/units";

interface RecipeInteractiveProps {
  recipe: RecipeDetail;
  /** Server-rendered nutrition / notes / source panels. */
  extras: ReactNode;
}

type DetectedTimer = ReturnType<typeof findTimers>[number];
type WakeStatus =
  | "idle"
  | "requesting"
  | "active"
  | "released"
  | "denied"
  | "unsupported";

interface ActiveTimer {
  id: string;
  label: string;
  totalSeconds: number;
  remaining: number;
  running: boolean;
  alarmActive: boolean;
  stepNumber: number;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
}

function groupItems<T>(items: T[], getName: (item: T) => string) {
  const groups: Array<{ name: string; items: T[] }> = [];
  for (const item of items) {
    const name = getName(item).trim();
    const existing = groups.find((group) => group.name === name);
    if (existing) existing.items.push(item);
    else groups.push({ name, items: [item] });
  }
  return groups;
}

function scaleLabel(value: number): string {
  if (value === 0.5) return "½×";
  return `${String(value).replace(".", ",")}×`;
}

function timerKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `timer-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function readChecklist(recipeId: string): {
  ingredients: Set<string>;
  steps: Set<string>;
} {
  if (typeof window === "undefined") {
    return { ingredients: new Set(), steps: new Set() };
  }
  try {
    const raw = window.sessionStorage.getItem(`opskrifter:cook:${recipeId}`);
    if (!raw) {
      return { ingredients: new Set(), steps: new Set() };
    }
    const parsed = JSON.parse(raw) as {
      ingredients?: unknown;
      steps?: unknown;
    };
    return {
      ingredients: new Set(
        Array.isArray(parsed.ingredients)
          ? parsed.ingredients.filter((id): id is string => typeof id === "string")
          : [],
      ),
      steps: new Set(
        Array.isArray(parsed.steps)
          ? parsed.steps.filter((id): id is string => typeof id === "string")
          : [],
      ),
    };
  } catch {
    return { ingredients: new Set(), steps: new Set() };
  }
}

export function RecipeInteractive({ recipe, extras }: RecipeInteractiveProps) {
  const { t } = useI18n();
  const [scale, setScale] = useState(1);
  const [customScale, setCustomScale] = useState("");
  const [scaleError, setScaleError] = useState<string | null>(null);
  const [cookMode, setCookMode] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(
    () => readChecklist(recipe.id).ingredients,
  );
  const [checkedSteps, setCheckedSteps] = useState<Set<string>>(
    () => readChecklist(recipe.id).steps,
  );
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const [wakeStatus, setWakeStatus] = useState<WakeStatus>("idle");

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const notifiedRef = useRef<Set<string>>(new Set());

  const storageKey = `opskrifter:cook:${recipe.id}`;
  const image = imageUrl(recipe.imagePath ?? recipe.imageThumbPath);
  const scaledServings = formatServings(
    recipe.servings * scale,
    recipe.servingLabel,
  );

  const ingredientGroups = useMemo(
    () => groupItems(recipe.ingredients, (item) => item.groupName ?? ""),
    [recipe.ingredients],
  );

  const hasEstimatedAmounts = useMemo(
    () => recipe.ingredients.some((ingredient) => ingredient.amountEstimated),
    [recipe.ingredients],
  );

  const stepGroups = useMemo(
    () => groupItems(recipe.steps, (step) => step.groupName ?? ""),
    [recipe.steps],
  );

  const stepNumbers = useMemo(() => {
    const numbers = new Map<string, number>();
    recipe.steps.forEach((step, index) => numbers.set(step.id, index + 1));
    return numbers;
  }, [recipe.steps]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          ingredients: [...checkedIngredients],
          steps: [...checkedSteps],
        }),
      );
    } catch {
      // Private browsing modes can disable storage.
    }
  }, [storageKey, checkedIngredients, checkedSteps]);

  const ensureAudio = useCallback(() => {
    try {
      if (!audioRef.current) {
        audioRef.current = new AudioContext();
      }
      if (audioRef.current.state === "suspended") {
        void audioRef.current.resume();
      }
      return audioRef.current;
    } catch {
      return null;
    }
  }, []);

  const playAlarmMelody = useCallback(() => {
    const context = ensureAudio();
    if (!context) return;
    const now = context.currentTime;
    const melody = [880, 1108.73, 1318.51, 1108.73, 987.77, 1318.51, 1760];
    melody.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + index * 0.18;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.32);
    });
  }, [ensureAudio]);

  const requestNotifications = useCallback(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "default") {
      void Notification.requestPermission().catch(() => {});
    }
  }, []);

  const startTimer = useCallback(
    (timer: DetectedTimer, stepNumber: number) => {
      ensureAudio();
      requestNotifications();
      setTimers((current) => [
        ...current,
        {
          id: timerKey(),
          label: timer.text,
          totalSeconds: timer.seconds,
          remaining: timer.seconds,
          running: true,
          alarmActive: false,
          stepNumber,
        },
      ]);
    },
    [ensureAudio, requestNotifications],
  );

  const toggleTimer = useCallback((id: string) => {
    notifiedRef.current.delete(id);
    setTimers((current) =>
      current.map((timer) => {
        if (timer.id !== id) return timer;
        if (timer.remaining === 0) {
          return {
            ...timer,
            remaining: timer.totalSeconds,
            running: true,
            alarmActive: false,
          };
        }
        return { ...timer, running: !timer.running };
      }),
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    notifiedRef.current.delete(id);
    setTimers((current) =>
      current.map((timer) =>
        timer.id === id
          ? {
              ...timer,
              remaining: timer.totalSeconds,
              running: false,
              alarmActive: false,
            }
          : timer,
      ),
    );
  }, []);

  const removeTimer = useCallback((id: string) => {
    notifiedRef.current.delete(id);
    setTimers((current) => current.filter((timer) => timer.id !== id));
  }, []);

  const dismissTimer = useCallback((id: string) => {
    setTimers((current) =>
      current.map((timer) =>
        timer.id === id ? { ...timer, alarmActive: false } : timer,
      ),
    );
  }, []);

  const hasRunningTimer = timers.some(
    (timer) => timer.running && timer.remaining > 0,
  );
  const hasAlarm = timers.some((timer) => timer.alarmActive);

  useEffect(() => {
    if (!hasRunningTimer) return;
    const interval = window.setInterval(() => {
      setTimers((current) =>
        current.map((timer) => {
          if (!timer.running || timer.remaining <= 0) return timer;
          const remaining = Math.max(0, timer.remaining - 1);
          return {
            ...timer,
            remaining,
            running: remaining > 0,
            alarmActive: remaining === 0 ? true : timer.alarmActive,
          };
        }),
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasRunningTimer]);

  useEffect(() => {
    if (!hasAlarm) return;
    playAlarmMelody();
    const interval = window.setInterval(playAlarmMelody, 2800);
    return () => window.clearInterval(interval);
  }, [hasAlarm, playAlarmMelody]);

  useEffect(() => {
    for (const timer of timers) {
      if (timer.remaining !== 0 || notifiedRef.current.has(timer.id)) continue;
      notifiedRef.current.add(timer.id);
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(t("cook.timerDone"), {
            body: timer.label,
            tag: timer.id,
          });
        } catch {
          // Notifications can be unavailable in embedded browsers.
        }
      }
    }
  }, [t, timers]);

  useEffect(() => {
    if (!cookMode) return;

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;
    const wakeLock = (
      navigator as Navigator & {
        wakeLock?: {
          request: (type: "screen") => Promise<WakeLockSentinelLike>;
        };
      }
    ).wakeLock;

    const requestWakeLock = async () => {
      if (!wakeLock) {
        setWakeStatus("unsupported");
        return;
      }
      try {
        setWakeStatus("requesting");
        sentinel = await wakeLock.request("screen");
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        setWakeStatus("active");
        sentinel.addEventListener("release", () => {
          if (!cancelled) setWakeStatus("released");
        });
      } catch {
        if (!cancelled) setWakeStatus("denied");
      }
    };

    void requestWakeLock();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && !sentinel) {
        void requestWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (sentinel) void sentinel.release().catch(() => {});
    };
  }, [cookMode]);

  useEffect(() => {
    if (!cookMode) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCookMode(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [cookMode]);

  const toggleIngredient = (id: string) => {
    setCheckedIngredients((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleStep = (id: string) => {
    setCheckedSteps((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyCustomScale = () => {
    const value = Number(customScale.trim().replace(",", "."));
    if (!Number.isFinite(value) || value < MIN_SCALE || value > MAX_SCALE) {
      setScaleError(t("view.scaleError", { min: MIN_SCALE, max: MAX_SCALE }));
      return;
    }
    setScale(sanitizeScale(value));
    setScaleError(null);
  };

  return (
    <>
      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,21rem)_1fr] lg:gap-8">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <section className={panelClass} aria-labelledby="ingredients-heading">
            <div className="flex items-baseline justify-between gap-3 border-b border-line-soft px-5 py-4">
              <h2 id="ingredients-heading" className="font-display text-2xl text-ink">
                {t("view.ingredients")}
              </h2>
              <span className="text-xs font-medium text-ink-faint">
                {scaledServings}
              </span>
            </div>

            <div className="border-b border-line-soft px-5 py-4" data-testid="scale-control">
              <div className="flex items-center justify-between gap-2">
                <span className={eyebrowClass}>{t("view.scale")}</span>
                <button
                  type="button"
                  onClick={() => {
                    setScale(1);
                    setCustomScale("");
                    setScaleError(null);
                  }}
                  className={cn(
                    "min-h-11 px-1 text-xs font-semibold text-ink-faint transition-colors hover:text-forest",
                    scale === 1 && "invisible",
                  )}
                >
                  {t("view.reset")}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={t("view.scaleRecipe")}>
                {SCALE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setScale(preset);
                      setCustomScale("");
                      setScaleError(null);
                    }}
                    aria-pressed={scale === preset}
                    className={cn(
                      chipClass,
                      focusRing,
                      scale === preset ? chipActiveClass : chipIdleClass,
                      "min-h-11 justify-center",
                    )}
                    data-testid={`scale-${String(preset).replace(".", "-")}`}
                  >
                    {scaleLabel(preset)}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <label className="sr-only" htmlFor="custom-scale">
                  {t("view.customScale")}
                </label>
                <input
                  id="custom-scale"
                  type="text"
                  inputMode="decimal"
                  value={customScale}
                  onChange={(event) => setCustomScale(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") applyCustomScale();
                  }}
                  placeholder={t("view.customPlaceholder")}
                  className="min-h-11 w-24 rounded-full border border-line bg-paper-raised px-3 text-sm text-ink placeholder:text-ink-faint/70 focus:border-forest/50 focus:outline-none focus:ring-2 focus:ring-forest/15"
                  aria-invalid={scaleError ? true : undefined}
                />
                <button
                  type="button"
                  onClick={applyCustomScale}
                  className={cn(
                    chipClass,
                    chipIdleClass,
                    focusRing,
                    "min-h-11",
                  )}
                >
                  {t("view.apply")}
                </button>
                <span className="text-xs text-ink-faint" data-testid="scale-current">
                  {scaleLabel(scale)} · {scaledServings}
                </span>
              </div>
              {scaleError ? (
                <p className="mt-1.5 text-xs text-terracotta-deep" role="alert">
                  {scaleError}
                </p>
              ) : null}
            </div>

            <div className="px-5 py-4" data-testid="ingredient-list">
              {ingredientGroups.map((group, groupIndex) => (
                <div key={group.name || `group-${groupIndex}`}>
                  {group.name ? (
                    <h3 className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-terracotta-deep first:mt-0">
                      {group.name}
                    </h3>
                  ) : null}
                  <ul className="divide-y divide-line-soft/80">
                    {group.items.map((ingredient) => {
                      const amount = formatIngredientAmount(ingredient, { scale });
                      return (
                        <li
                          key={ingredient.id}
                          className="grid grid-cols-[5.25rem_1fr] gap-3 py-2.5 text-sm leading-snug"
                          data-testid="ingredient-row"
                        >
                          <span
                            className="text-right font-semibold tabular-nums text-forest"
                            data-testid="ingredient-amount"
                          >
                            {amount.text || "—"}
                          </span>
                          <span className="text-ink">
                            {ingredient.item}
                            {ingredient.prepNote ? (
                              <span className="text-ink-faint">
                                , {ingredient.prepNote}
                              </span>
                            ) : null}
                            {ingredient.optional ? (
                              <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
                                {t("view.optional")}
                              </span>
                            ) : null}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              {hasEstimatedAmounts ? (
                <p className="mt-3 text-xs leading-snug text-ink-faint" data-testid="estimated-legend">
                  {t("view.amountsEstimated")}
                </p>
              ) : null}
            </div>
          </section>

          {extras}
        </aside>

        <section
          className={cn(panelClass, "px-5 py-5 sm:px-7 sm:py-6")}
          aria-labelledby="steps-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="steps-heading" className="font-display text-2xl text-ink">
                {t("view.method")}
              </h2>
              <p className="mt-1 text-xs text-ink-faint">
                {t("view.methodHint")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCookMode(true)}
              className={buttonStyles("primary")}
              data-testid="cook-mode-open"
            >
              <ChefHat className="size-4" aria-hidden="true" />
              {t("view.cookMode")}
            </button>
          </div>

          <div data-testid="step-list">
            {stepGroups.map((group, groupIndex) => (
              <div key={group.name || `step-group-${groupIndex}`}>
                {group.name ? (
                  <h3 className="mb-1 mt-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-terracotta-deep first:mt-4">
                    {group.name}
                  </h3>
                ) : null}
                <ol className="mt-4 space-y-5">
                  {group.items.map((step) => {
                    const currentStep = stepNumbers.get(step.id) ?? 0;
                    return (
                      <li
                        key={step.id}
                        className="grid grid-cols-[2rem_1fr] gap-3"
                        data-testid="step-row"
                      >
                        <span className="mt-0.5 grid size-8 place-items-center rounded-full bg-forest-soft font-display text-sm font-semibold text-forest">
                          {currentStep}
                        </span>
                        <p className="min-w-0 text-[0.98rem] leading-relaxed text-ink sm:text-[1.02rem]">
                          <RichStepText
                            text={step.instruction}
                            ingredients={recipe.ingredients}
                            scale={scale}
                            stepNumber={currentStep}
                            onStartTimer={startTimer}
                          />
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        </section>
      </div>

      {timers.length === 0 ? (
        <div className="h-4" />
      ) : (
        <div className="h-24" aria-hidden="true" />
      )}

      {timers.length > 0 && !cookMode ? (
        <TimerDock
          timers={timers}
          onToggle={toggleTimer}
          onReset={resetTimer}
          onRemove={removeTimer}
          onDismiss={dismissTimer}
          onOpenCook={() => setCookMode(true)}
        />
      ) : null}

      {!cookMode && timers.length === 0 ? (
        <button
          type="button"
          onClick={() => setCookMode(true)}
          className={cn(
            buttonStyles("primary", "lg"),
            "fixed bottom-4 right-4 z-30 shadow-lift lg:hidden",
          )}
          style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}
          data-testid="cook-mode-open-mobile"
        >
          <ChefHat className="size-5" aria-hidden="true" />
          {t("view.cook")}
        </button>
      ) : null}

      {cookMode ? (
        <CookMode
          recipe={recipe}
          image={image}
          scale={scale}
          scaledServings={scaledServings}
          ingredientGroups={ingredientGroups}
          stepGroups={stepGroups}
          stepNumbers={stepNumbers}
          checkedIngredients={checkedIngredients}
          checkedSteps={checkedSteps}
          onToggleIngredient={toggleIngredient}
          onToggleStep={toggleStep}
          onClose={() => {
            setWakeStatus("idle");
            setCookMode(false);
          }}
          closeButtonRef={closeButtonRef}
          timers={timers}
          onToggleTimer={toggleTimer}
          onResetTimer={resetTimer}
          onRemoveTimer={removeTimer}
          onDismissTimer={dismissTimer}
          onStartTimer={startTimer}
          wakeStatus={wakeStatus}
        />
      ) : null}
    </>
  );
}

function RichStepText({
  text,
  ingredients,
  scale,
  stepNumber,
  onStartTimer,
  cook = false,
}: {
  text: string;
  ingredients: RecipeDetail["ingredients"];
  scale: number;
  stepNumber: number;
  onStartTimer: (timer: DetectedTimer, stepNumber: number) => void;
  cook?: boolean;
}) {
  const { t } = useI18n();
  const timers = findTimers(text);
  const mentions = findIngredientMentions(
    text,
    ingredients.map((ingredient) => ({ item: ingredient.item })),
  );
  const nonOverlappingMentions = mentions.filter(
    (mention) =>
      !timers.some(
        (timer) => mention.start < timer.end && timer.start < mention.end,
      ),
  );

  const events = [
    ...timers.map((timer) => ({
      kind: "timer" as const,
      start: timer.start,
      end: timer.end,
      timer,
    })),
    ...nonOverlappingMentions.map((mention) => ({
      kind: "mention" as const,
      start: mention.start,
      end: mention.end,
      mention,
    })),
  ].sort((a, b) => a.start - b.start);

  const nodes: ReactNode[] = [];
  let cursor = 0;

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (event.start < cursor) continue;
    if (event.start > cursor) {
      nodes.push(
        convertTemperaturesInText(text.slice(cursor, event.start), "metric"),
      );
    }

    if (event.kind === "timer") {
      nodes.push(
        <button
          key={`timer-${index}`}
          type="button"
          onClick={() => onStartTimer(event.timer, stepNumber)}
          className={cn(
            "mx-0.5 inline-flex items-center gap-1 rounded-full bg-forest-soft font-semibold text-forest transition-colors hover:bg-forest hover:text-paper",
            focusRing,
            cook ? "px-2.5 py-1 text-[0.7em]" : "px-2 py-0.5 text-[0.78em]",
          )}
          aria-label={t("view.startTimerFor", { time: event.timer.text })}
          data-testid="step-timer"
        >
          <Timer className="size-3" aria-hidden="true" />
          {text.slice(event.start, event.end)}
        </button>,
      );
    } else {
      const ingredient = ingredients[event.mention.ingredientIndex];
      const amount = formatIngredientAmount(ingredient, { scale }).text;
      nodes.push(
        <span
          key={`mention-${index}`}
          className="rounded bg-terracotta-soft/60 px-0.5 font-semibold text-ink"
        >
          {text.slice(event.start, event.end)}
          {amount ? (
            <span
              className={cn(
                "ml-1 font-semibold text-terracotta-deep",
                cook ? "text-[0.72em]" : "text-[0.78em]",
              )}
              data-testid="step-inline-amount"
            >
              ({amount})
            </span>
          ) : null}
        </span>,
      );
    }

    cursor = event.end;
  }

  if (cursor < text.length) {
    nodes.push(convertTemperaturesInText(text.slice(cursor), "metric"));
  }

  return <>{nodes}</>;
}

function WakeBadge({ status }: { status: WakeStatus }) {
  const { t } = useI18n();
  if (status === "idle") return null;
  const copy: Record<Exclude<WakeStatus, "idle">, string> = {
    requesting: t("wake.requesting"),
    active: t("wake.active"),
    released: t("wake.released"),
    denied: t("wake.denied"),
    unsupported: t("wake.unsupported"),
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide",
        status === "active"
          ? "border-forest/20 bg-forest-soft text-forest"
          : "border-line bg-paper-deep text-ink-faint",
      )}
      data-testid="wake-lock-badge"
    >
      <Lock className="size-3" aria-hidden="true" />
      {copy[status]}
    </span>
  );
}

function CookMode({
  recipe,
  image,
  scale,
  scaledServings,
  ingredientGroups,
  stepGroups,
  stepNumbers,
  checkedIngredients,
  checkedSteps,
  onToggleIngredient,
  onToggleStep,
  onClose,
  closeButtonRef,
  timers,
  onToggleTimer,
  onResetTimer,
  onRemoveTimer,
  onDismissTimer,
  onStartTimer,
  wakeStatus,
}: {
  recipe: RecipeDetail;
  image: string | null;
  scale: number;
  scaledServings: string;
  ingredientGroups: Array<{ name: string; items: RecipeDetail["ingredients"] }>;
  stepGroups: Array<{ name: string; items: RecipeDetail["steps"] }>;
  stepNumbers: Map<string, number>;
  checkedIngredients: Set<string>;
  checkedSteps: Set<string>;
  onToggleIngredient: (id: string) => void;
  onToggleStep: (id: string) => void;
  onClose: () => void;
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;
  timers: ActiveTimer[];
  onToggleTimer: (id: string) => void;
  onResetTimer: (id: string) => void;
  onRemoveTimer: (id: string) => void;
  onDismissTimer: (id: string) => void;
  onStartTimer: (timer: DetectedTimer, stepNumber: number) => void;
  wakeStatus: WakeStatus;
}) {
  const { t, tCount } = useI18n();
  const doneSteps = checkedSteps.size;
  const totalSteps = recipe.steps.length;

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-paper"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cook-mode-title"
      data-testid="cook-mode"
    >
      <header className="shrink-0 border-b border-line bg-paper-raised/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className={eyebrowClass}>{t("cook.eyebrow")}</p>
            <h2
              id="cook-mode-title"
              className="truncate font-display text-xl text-ink sm:text-2xl"
            >
              {recipe.title}
            </h2>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink-soft sm:inline-flex">
            {scaledServings} · {scaleLabel(scale)}
          </span>
          <WakeBadge status={wakeStatus} />
          <span className="text-xs font-medium text-ink-faint">
            {doneSteps}/{totalSteps}
          </span>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-paper text-ink transition-colors hover:bg-paper-deep",
              focusRing,
            )}
            aria-label={t("cook.exit")}
            data-testid="cook-mode-close"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,23rem)_1fr] lg:gap-10 lg:py-10">
          <aside>
            {image ? (
              <div className="mb-5 aspect-[16/9] overflow-hidden rounded-2xl border border-line-soft bg-paper-deep">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image}
                  alt=""
                  className="size-full object-cover"
                  aria-hidden="true"
                />
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
              <h3 className="font-display text-2xl text-ink">
                {t("cook.ingredients")}
              </h3>
              <span className="text-sm font-medium text-ink-faint">
                {scaledServings}
              </span>
            </div>
            <div className="mt-2">
              {ingredientGroups.map((group, groupIndex) => (
                <div key={group.name || `cook-group-${groupIndex}`}>
                  {group.name ? (
                    <h4 className="mb-1 mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-deep">
                      {group.name}
                    </h4>
                  ) : null}
                  <ul className="divide-y divide-line-soft/80">
                    {group.items.map((ingredient) => {
                      const checked = checkedIngredients.has(ingredient.id);
                      const amount = formatIngredientAmount(ingredient, { scale });
                      return (
                        <li key={ingredient.id}>
                          <label
                            className="flex cursor-pointer items-start gap-3 py-3"
                            data-testid="cook-ingredient"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleIngredient(ingredient.id)}
                              className="mt-0.5 size-6 shrink-0 rounded border-line text-forest accent-forest"
                            />
                            <span className="min-w-0 flex-1">
                              <span
                                className={cn(
                                  "flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xl leading-snug text-ink sm:text-2xl",
                                  checked && "text-ink-faint line-through",
                                )}
                              >
                                <span className="font-semibold tabular-nums text-forest">
                                  {amount.text || "—"}
                                </span>
                                <span>{ingredient.item}</span>
                              </span>
                              {ingredient.prepNote ? (
                                <span className="mt-0.5 block text-base text-ink-faint">
                                  {ingredient.prepNote}
                                </span>
                              ) : null}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </aside>

          <section aria-labelledby="cook-steps-heading">
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
              <h3
                id="cook-steps-heading"
                className="font-display text-2xl text-ink"
              >
                {t("cook.method")}
              </h3>
              <span className="text-sm font-medium text-ink-faint">
                {tCount("cook.stepCount", totalSteps)}
              </span>
            </div>
            {stepGroups.map((group, groupIndex) => (
              <div key={group.name || `cook-step-group-${groupIndex}`}>
                {group.name ? (
                  <h4 className="mb-1 mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta-deep">
                    {group.name}
                  </h4>
                ) : null}
                <ol className="mt-5 space-y-7">
                  {group.items.map((step) => {
                    const currentStep = stepNumbers.get(step.id) ?? 0;
                    const checked = checkedSteps.has(step.id);
                    return (
                      <li
                        key={step.id}
                        className="grid grid-cols-[2.75rem_1fr] gap-4"
                        data-testid="cook-step"
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={
                            checked
                              ? t("cook.markStepNotDone", { step: currentStep })
                              : t("cook.markStepDone", { step: currentStep })
                          }
                          onClick={() => onToggleStep(step.id)}
                          className={cn(
                            "mt-0.5 grid size-11 place-items-center rounded-full border-2 font-display text-lg font-semibold transition-colors",
                            focusRing,
                            checked
                              ? "border-forest bg-forest text-paper"
                              : "border-line bg-paper-raised text-forest hover:border-forest/40",
                          )}
                        >
                          {checked ? (
                            <Check className="size-5" aria-hidden="true" />
                          ) : (
                            currentStep
                          )}
                        </button>
                        <p
                          className={cn(
                            "min-w-0 text-xl leading-relaxed text-ink sm:text-2xl",
                            checked && "text-ink-faint line-through",
                          )}
                        >
                          <RichStepText
                            text={step.instruction}
                            ingredients={recipe.ingredients}
                            scale={scale}
                            stepNumber={currentStep}
                            onStartTimer={onStartTimer}
                            cook
                          />
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </section>
        </div>
      </div>

      {timers.length > 0 ? (
        <TimerDock
          timers={timers}
          onToggle={onToggleTimer}
          onReset={onResetTimer}
          onRemove={onRemoveTimer}
          onDismiss={onDismissTimer}
          cook
        />
      ) : (
        <div className="shrink-0 border-t border-line bg-paper-raised px-4 py-2.5 text-center text-xs text-ink-faint">
          {t("cook.timerHint")}
        </div>
      )}
    </div>
  );
}

function TimerDock({
  timers,
  onToggle,
  onReset,
  onRemove,
  onDismiss,
  onOpenCook,
  cook = false,
}: {
  timers: ActiveTimer[];
  onToggle: (id: string) => void;
  onReset: (id: string) => void;
  onRemove: (id: string) => void;
  onDismiss: (id: string) => void;
  onOpenCook?: () => void;
  cook?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div
      className={cn(
        "border-t border-line bg-paper-raised/98 backdrop-blur",
        cook ? "shrink-0" : "fixed inset-x-0 bottom-0 z-50 shadow-lift",
      )}
      data-testid="timer-dock"
    >
      <div
        className="mx-auto flex max-w-7xl items-stretch gap-2 px-3 pt-2.5"
        style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
        {timers.map((timer) => (
          <div
            key={timer.id}
            className={cn(
              "flex items-center gap-1.5 rounded-xl border px-3 py-2",
              cook
                ? "min-w-[calc(100vw-1.5rem)] sm:min-w-[17rem]"
                : "min-w-[15rem]",
              timer.remaining === 0
                ? "border-terracotta/30 bg-terracotta-soft/50"
                : "border-line bg-paper",
            )}
            data-testid="timer-item"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
                {t("cook.timerStep", {
                  step: timer.stepNumber,
                  label: timer.label,
                })}
              </p>
              <p
                className={cn(
                  "font-display text-2xl tabular-nums leading-tight",
                  timer.remaining === 0 ? "text-terracotta-deep" : "text-ink",
                )}
                data-testid="timer-remaining"
                role="timer"
              >
                {formatTimerClock(timer.remaining)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggle(timer.id)}
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-paper-raised text-forest transition-colors hover:bg-forest-soft",
                focusRing,
              )}
              aria-label={timer.running ? t("cook.pauseTimer") : t("cook.startTimer")}
              data-testid="timer-pause"
            >
              {timer.running ? (
                <Pause className="size-4" aria-hidden="true" />
              ) : (
                <Play className="size-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onReset(timer.id)}
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-paper-raised text-ink-soft transition-colors hover:bg-paper-deep",
                focusRing,
              )}
              aria-label={t("cook.resetTimer")}
              data-testid="timer-reset"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
            </button>
            {timer.alarmActive ? (
              <button
                type="button"
                onClick={() => onDismiss(timer.id)}
                className={cn(
                  "grid size-11 shrink-0 place-items-center rounded-full text-terracotta-deep transition-colors hover:bg-terracotta-soft",
                  focusRing,
                )}
                aria-label={t("cook.dismissTimer")}
                data-testid="timer-dismiss"
              >
                <BellOff className="size-4" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onRemove(timer.id)}
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full text-ink-faint transition-colors hover:bg-paper-deep hover:text-ink",
                focusRing,
              )}
              aria-label={t("cook.removeTimer")}
              data-testid="timer-remove"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}
        </div>
        {onOpenCook ? (
          <button
            type="button"
            onClick={onOpenCook}
            className={cn(
              "grid size-11 shrink-0 place-items-center self-center rounded-full border border-line bg-paper-raised text-forest transition-colors hover:bg-forest-soft",
              focusRing,
            )}
            aria-label={t("cook.openCookMode")}
            title={t("cook.openCookMode")}
            data-testid="timer-open-cook"
          >
            <ChefHat className="size-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
