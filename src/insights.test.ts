import { test, expect } from "vitest";
import { summary, breakdown } from "./insights";
import { predict, seed } from "./model";
test("extracts problem verbatim including negation", () => {
  expect(
    summary("Guten Morgen! Seit gestern startet mein Laptop nicht. Danke!"),
  ).toBe("Seit gestern startet mein Laptop nicht.");
});
test("aged and urgent exclude resolved even on the cutoff", () => {
  const now = Date.now();
  const x = {
    ...seed(now)[0],
    team: "Hardware",
    created: now - 48 * 3600000,
    priority: 2,
    status: 1,
  };
  const row = breakdown(
    [x, { ...x, status: 2 }, { ...x, created: now, priority: 0 }],
    now,
  )[3];
  expect(row).toMatchObject({
    total: 3,
    open: 2,
    aged: 1,
    urgent: 1,
    resolved: 1,
  });
});
test("compound and typo recovery, but all-clear stays manual", () => {
  expect(predict("Passwrot").team).toBe("Zugang");
  expect(predict("Druckerproblem").team).toBe("Hardware");
  expect(predict("Kein Problem mit dem Drucker").team).toBeNull();
});
