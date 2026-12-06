import { expect, open, test, type App } from "nsh/test";

function savedRecords(app: App) {
  return Object.fromEntries(Object.entries(app.storage()).map(([key, value]) => [key, JSON.parse(value)]));
}

test("Deck information neither validates nor saves an empty or completed form, but Save deck submits once", async () => {
  const app = await open("./fixtures/ActionTransitions.tsx");
  const state = () => ({ alerts: app.count("role:alert"), records: savedRecords(app) });

  await app.press("label:Deck information");
  const empty = state();
  await app.type("label:Deck title", "Bird calls");
  await app.press("label:Deck information");
  const completed = state();
  await app.press("label:Save deck");

  expect({ empty, completed, saved: state() }).toEqual({
    empty: { alerts: 0, records: {} },
    completed: { alerts: 0, records: {} },
    saved: { alerts: 0, records: { "deck-1": { title: "Bird calls" } } },
  });
});

test("Timed practice can be selected without a title, but starting a session writes once only after validation", async () => {
  const app = await open("./fixtures/ActionTransitions.tsx");

  await app.press("label:Timed practice");
  expect(app.accessibility("label:Timed practice")?.selected).toBe(true);
  expect(app.count("role:alert")).toBe(0);
  expect(savedRecords(app)).toEqual({});

  await app.press("label:Start practice");
  expect(savedRecords(app)).toEqual({});
  expect(app.accessibility("role:alert")?.name).toMatch(/required/i);

  await app.type("label:Deck title", "Night birds");
  await app.press("label:Start practice");
  expect(app.count("role:alert")).toBe(0);
  expect(savedRecords(app)).toEqual({
    "deck-1": { title: "Night birds" },
    "session-1": { title: "Night birds", timed: true },
  });
});
