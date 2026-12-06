import { expect, open, test, type App } from "nsh/test";

function lavaMatchup(app: App) {
  const row = app.accessibility("label:Opponent matchups")?.children.find(node => node.name.startsWith("Lava Loon"));
  const numbers = row?.name.match(/[+-]?\d+/g);
  if (!numbers) throw new Error("No win rate shown for Lava Loon");
  const [current, previous, change] = numbers.map(Number);
  return { current, previous, change };
}

test("Removing and restoring anti-air defenders compares the Lava Loon matchup to the last deck", async () => {
  const app = await open("./fixtures/Deck.tsx");
  const defended = lavaMatchup(app);

  await app.press("label:Use anti-air defenders");
  const exposed = lavaMatchup(app);
  expect(exposed.current).toBeLessThan(defended.current);
  expect(exposed.previous).toBe(defended.current);
  expect(exposed.change).toBe(exposed.current - defended.current);

  await app.press("label:Use anti-air defenders");
  const restored = lavaMatchup(app);
  expect(restored.current).toBeGreaterThan(exposed.current);
  expect(restored.previous).toBe(exposed.current);
  expect(restored.change).toBe(restored.current - exposed.current);
});
