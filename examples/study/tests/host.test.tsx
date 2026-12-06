import { expect, open, test } from "nsh/test";

test("Desktop carousel arrows reveal a deck and return to the first deck", async () => {
  const app = await open("./fixtures/Host.tsx", { platform: "macos", reducedMotion: true });
  expect(app.layout("label:Trees")).toMatchObject({ clipped: true });

  await app.press("label:Next");
  expect(app.layout("label:Trees")).toMatchObject({ clipped: false });
  await app.press("label:Trees");
  expect(app.texts()).toContain("Studying trees");

  await app.press("label:Previous");
  expect(app.layout("label:Trees")).toMatchObject({ clipped: true });
  await app.press("label:Birds");
  expect(app.texts()).toContain("Studying birds");
});

test("A phone carousel reveals a deck by swiping instead of showing desktop arrows", async () => {
  const app = await open("./fixtures/Host.tsx", { platform: "ios", reducedMotion: true });
  expect(app.shows("label:Next")).toBe(false);
  expect(app.layout("label:Trees")).toMatchObject({ clipped: true });

  await app.drag("label:Birds", { x: -150, y: 0 });
  expect(app.layout("label:Trees")).toMatchObject({ clipped: false });
  expect(app.shows("label:Previous")).toBe(false);
  await app.press("label:Trees");
  expect(app.texts()).toContain("Studying trees");
});
