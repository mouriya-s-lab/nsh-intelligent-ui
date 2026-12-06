import { expect, open, test } from "nsh/test";

test("Japanese and Chinese policy buttons describe their respective dialogs", async () => {
  const app = await open("./fixtures/SemanticGroups.tsx", { reducedMotion: true });

  for (const [name, details] of [
    ["配送日数", "通常は3営業日です。"],
    ["退货期限", "收货后30天内可退货。"],
  ]) {
    await app.press(`role:button[${name}]`);
    expect(app.accessibility("role:dialog")).toMatchObject({ description: name });
    expect(app.shows(`role:dialog >> text:${details}`)).toBe(true);
    await app.keyboard.press("escape");
  }
});

test("An explicit name distinguishes extended and standard warranty buttons with identical visible text", async () => {
  const app = await open("./fixtures/SemanticGroups.tsx", { reducedMotion: true });

  await app.press("role:button[Extended warranty]");
  expect(app.accessibility("role:dialog")).toMatchObject({ label: "Extended warranty" });
  expect(app.shows("role:dialog[Extended warranty] >> text:Registration adds one year.")).toBe(true);
  await app.keyboard.press("escape");

  await app.press("role:button[Warranty]");
  expect(app.accessibility("role:dialog")).toMatchObject({ description: "Warranty" });
  expect(app.shows("role:dialog >> text:Coverage lasts two years.")).toBe(true);
});

test("The named icon buttons navigate to practice instructions and the review schedule", async () => {
  const app = await open("./fixtures/SemanticGroups.tsx", { platform: "macos", reducedMotion: true });
  expect(app.shows("role:button[Review schedule]")).toBe(true);
  await app.press("role:button[Practice instructions]");
  expect(app.shows("role:dialog[Practice instructions] >> text:Read each word aloud.")).toBe(true);
  await app.keyboard.press("escape");
  expect(app.shows("role:dialog")).toBe(false);
  await app.keyboard.press("tab");
  await app.keyboard.press("enter");
  expect(app.shows("role:dialog[Review schedule] >> text:Review again tomorrow.")).toBe(true);
  await app.keyboard.press("escape");
  expect(app.shows("role:dialog")).toBe(false);
});
