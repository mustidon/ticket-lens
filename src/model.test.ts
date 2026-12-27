import { test, expect } from "vitest";
import { seed, predict, trend, priority } from "./model";
test("mixed requests need a person even if urgent", () => {
  expect(priority("Dringend: VPN und Drucker")).toBe(2);
  expect(predict("VPN und Drucker").team).toBeNull();
  expect(predict("Konto gesperrt").team).toBe("Zugang");
});
test("calendar totals stay consistent across daylight saving", () => {
  const now = +new Date(2026, 9, 29, 12);
  const items = seed(now);
  expect(trend(items, 14, now).reduce((a, b) => a + b.count, 0)).toBe(
    items.length,
  );
  expect(new Set(items.map((x) => x.id)).size).toBe(items.length);
});
