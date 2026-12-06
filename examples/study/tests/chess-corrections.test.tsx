import { expect, open, test, type App } from "nsh/test";

function resume(score: string, lesson: { line?: string; fen?: string; side?: "black" | "white" } = {}) {
  return open("./fixtures/ChessCorrections.tsx", {
    storage: { score, line: "e4 e5 Nf3", ...lesson }, clock: {},
  });
}

function expectScore(app: App, score: string, revisions: number) {
  expect(app.storage().score).toBe(score);
  expect(app.texts()).toContain(`Score revisions: ${revisions}`);
}

async function attemptPress(app: App, selector: string) {
  await app.press(selector).catch((error: unknown) => expect(error).toMatchObject({ code: "ERR_NSH_TEST_DISABLED" }));
}

async function expectReadOnly(app: App, score: string, warning: RegExp) {
  await app.clock!.runFor(500);
  expectScore(app, score, 0);
  expect(app.accessibility("role:alert")?.name).toMatch(warning);
  expect(app.texts()).toContain("Read-only");
  await expect(app.press("Undo")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
  await expect(app.press("Reset")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
  expectScore(app, score, 0);
}

test("An illegal saved second move is preserved instead of being replaced by the opponent's reply", async () => {
  const app = await resume("e4 e4");
  await expectReadOnly(app, "e4 e4", /stopped at e4/i);
});

const invalidLessons = [
  { name: "an invalid starting FEN", lesson: { fen: "8/8/8/8/8/8/8/8 w - - 0 1" }, warning: /invalid starting FEN/i },
  { name: "an illegal fourth move in the solution", lesson: { line: "e4 e5 Nf3 e4" }, warning: /invalid line at e4/i },
];

for (const { name, lesson, warning } of invalidLessons) {
  test(`White's puzzle with ${name} cannot save an automatic reply`, async () => {
    const app = await resume("e4", lesson);
    await expectReadOnly(app, "e4", warning);
  });

  test(`White's puzzle with ${name} cannot save a player's move from the displayed position`, async () => {
    const app = await resume("e4 e5", lesson);
    await attemptPress(app, "label:g1, white knight");
    const destination = "label:f3, empty";
    const legal = `${destination}, legal move`;
    await attemptPress(app, app.shows(legal) ? legal : destination);
    await expectReadOnly(app, "e4 e5", warning);
  });
}

test("Black can undo a player move and its reply, but cannot undo the opponent's opening move", async () => {
  const app = await resume("", { side: "black" });
  await app.clock!.runFor(500);
  expectScore(app, "e4", 1);
  await attemptPress(app, "Undo");
  await app.clock!.runFor(500);
  expectScore(app, "e4", 1);
  expect(app.enabled("Undo")).toBe(false);

  await app.press("label:e7, black pawn");
  await app.press("label:e5, empty, legal move");
  expectScore(app, "e4 e5", 2);
  await app.clock!.runFor(500);
  expectScore(app, "e4 e5 Nf3", 3);
  expect(app.texts()).toContain("Line complete");

  await app.press("Undo");
  await app.clock!.runFor(500);
  expectScore(app, "e4", 4);
  expect(app.shows("label:e7, black pawn")).toBe(true);
  expect(app.shows("label:g1, white knight")).toBe(true);
  expect(app.enabled("Undo")).toBe(false);
});
