import { expect, open, test } from "nsh/test";

test("An illegal pawn move leaves the score unchanged, and undo restores a captured pawn and the prior score", async () => {
  const app = await open("./fixtures/Chess.tsx");

  function expectBeforeCapture() {
    expect(app.shows("label:e4, white pawn")).toBe(true);
    expect(app.shows("label:f5, empty")).toBe(true);
    expect(app.shows("label:d5, black pawn")).toBe(true);
    const texts = app.texts();
    expect(texts).toContain("White to move");
    expect(texts).toContain("e4");
    expect(texts).toContain("d5");
    expect(texts).not.toContain("2.");
  }

  await app.press("label:e4, white pawn");
  await app.press("label:f5, empty");
  expectBeforeCapture();

  await app.press("label:e4, white pawn");
  await app.press("label:d5, black pawn, legal capture");
  expect(app.shows("label:e4, empty")).toBe(true);
  expect(app.shows("label:d5, white pawn")).toBe(true);
  expect(app.texts()).toContain("Black to move");
  expect(app.texts()).toContain("exd5");

  await app.press("Undo");
  expectBeforeCapture();
  expect(app.texts()).not.toContain("exd5");
});
