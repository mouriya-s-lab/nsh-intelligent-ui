import { expect, open, test, type App } from "nsh/test";

const entry = "./fixtures/ArenaPlacement.tsx";
const field = "label:Battlefield";

async function selectCard(app: App, price: string) {
  const name = app.texts().find(text => app.shows(`label:${text}, ${price}`));
  if (!name) throw new Error(`No card in hand with price ${price}`);
  const selector = `label:${name}, ${price}`;
  await app.press(selector);
  expect(app.accessibility(selector)?.selected).toBe(true);
  return name;
}

test("Battlefield guidance changes when the selected seven-elixir card can actually be deployed", async () => {
  const app = await open(entry, { clock: {}, width: 320, height: 900 });
  expect(app.texts()).toContain("5/10");
  const cheap = await selectCard(app, "3 elixir");
  expect(app.accessibility(field)?.value).toContain(cheap);
  expect(app.accessibility(field)?.value).toContain("Placement allowed");

  await app.press("label:Practice with heavy troops");
  expect(app.texts()).toContain("5/10");
  const heavy = await selectCard(app, "7 elixir, not enough elixir");
  expect(app.accessibility(field)?.value).toContain(heavy);
  expect(app.accessibility(field)?.value).toContain("Not enough elixir");
  await app.waitFor("text:7/10");
  expect(app.accessibility(field)?.value).toContain(heavy);
  expect(app.accessibility(field)?.value).toContain("Placement allowed");
  const bounds = app.layout(field)!;
  await app.press(field, { position: { x: bounds.width / 4, y: bounds.height * 3 / 4 } });
  expect(app.texts()).toContain("0/10");
  expect(app.texts()).not.toContain(heavy);
});

function remainingTime(app: App) {
  const time = app.texts().find(text => /^\d+:\d{2}$/.test(text));
  if (!time) throw new Error("No remaining match time on screen");
  return time;
}

test("The match countdown keeps pace when presentation frames are occasionally delayed", async () => {
  const regular = await open(entry, { clock: {} });
  const delayed = await open(entry, { clock: {} });
  const start = remainingTime(regular);

  for (let i = 0; i < 16; i++) {
    await regular.clock!.runFor(32);
    await delayed.clock!.fastForward(32);
  }
  await regular.clock!.runFor(640);
  await delayed.clock!.runFor(640);

  const remaining = remainingTime(regular);
  expect(remaining).not.toBe(start);
  expect(remainingTime(delayed)).toBe(remaining);
});
