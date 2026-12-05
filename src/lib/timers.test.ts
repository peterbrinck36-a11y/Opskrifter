import { describe, expect, it } from "vitest";

import { findTimers, formatDuration, formatTimerClock } from "./timers";

describe("timer detection", () => {
  it("finds a simple duration", () => {
    const timers = findTimers("Simmer for 15 minutes until reduced.");
    expect(timers).toHaveLength(1);
    expect(timers[0]).toMatchObject({ text: "15 minutes", seconds: 900 });
  });

  it("finds a range and uses the lower bound", () => {
    const timers = findTimers("Bake 25-30 mins until golden.");
    expect(timers).toHaveLength(1);
    expect(timers[0]).toMatchObject({ seconds: 1500, maxSeconds: 1800 });
    expect(timers[0].text).toBe("25-30 mins");
  });

  it("finds hours", () => {
    const timers = findTimers("Rest for 1 hour before slicing.");
    expect(timers[0]).toMatchObject({ seconds: 3600 });
  });

  it("finds Danish durations", () => {
    const timers = findTimers(
      "Steg kødet i 5-8 minutter, og lad saucen simre i ca. 10 minutter.",
    );
    expect(timers).toHaveLength(2);
    expect(timers[0]).toMatchObject({
      text: "5-8 minutter",
      seconds: 300,
      maxSeconds: 480,
    });
    expect(timers[1]).toMatchObject({ text: "10 minutter", seconds: 600 });
  });

  it("finds Danish hours, minutes and seconds", () => {
    expect(findTimers("Bag i 1 time.")[0].seconds).toBe(3600);
    expect(findTimers("Hvil i 1 time 30 minutter.")[0].seconds).toBe(5400);
    expect(findTimers("Kog i 30 sekunder.")[0].seconds).toBe(30);
  });

  it("does not mistake oven temperatures for durations", () => {
    const timers = findTimers("Heat the oven to 400°F and bake for 20 minutes.");
    expect(timers).toHaveLength(1);
    expect(timers[0].seconds).toBe(1200);
  });

  it("supports compound durations", () => {
    const timers = findTimers("Chill for 1 hour 30 minutes.");
    expect(timers[0]).toMatchObject({ seconds: 5400 });
  });

  it("ignores implausible durations", () => {
    expect(findTimers("Preheat for 30 hours.")).toEqual([]);
  });
});

describe("timer formatting", () => {
  it("formats clocks", () => {
    expect(formatTimerClock(900)).toBe("15:00");
    expect(formatTimerClock(3661)).toBe("1:01:01");
  });

  it("formats durations in words", () => {
    expect(formatDuration(5400)).toBe("1 hr 30 min");
    expect(formatDuration(900)).toBe("15 min");
  });
});
