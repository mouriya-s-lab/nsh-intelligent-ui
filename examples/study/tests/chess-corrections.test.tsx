import { expect, open, test, type App } from "nsh/test";

function resume(score: string, lesson: { line?: string; fen?: string; side?: "black" | "white"; mode?: "free" | "computer" | "view" } = {}) {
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

async function attemptQuietMove(app: App, fromLabel: string, to: string) {
  await attemptPress(app, `label:${fromLabel}`);
  const destination = `label:${to}, empty`;
  const legal = `${destination}, legal move`;
  await attemptPress(app, app.shows(legal) ? legal : destination);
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
    await attemptQuietMove(app, "g1, white knight", "f3");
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

const startingFields = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";
const startingFen = `${startingFields} 0 1`;

for (const [name, fen] of [
  ["a fullmove counter ending in text", `${startingFields} 0 1x`],
  ["a fractional halfmove counter", `${startingFields} 0.5 1`],
  ["missing move counters", startingFields],
]) {
  test(`Black's puzzle preserves the empty score for ${name}`, async () => {
    const app = await resume("", { side: "black", fen, line: "e4" });
    await expectReadOnly(app, "", /invalid starting FEN/i);
  });
}

test("Black's puzzle never saves an analysis pass as the opening move", async () => {
  const app = await resume("", { side: "black", fen: startingFen, line: "--" });
  await expectReadOnly(app, "", /invalid line at --/i);
});

test("A future analysis pass in the solution prevents saving even a legal first move", async () => {
  const app = await resume("", { fen: startingFen, line: "e4 --+" });
  await attemptQuietMove(app, "e2, white pawn", "e4");
  await expectReadOnly(app, "", /invalid line at --\+/i);
});

test("An analysis pass in the saved score cannot trigger a computer reply", async () => {
  const app = await resume("--", { mode: "computer", line: "" });
  await expectReadOnly(app, "--", /stopped at --/i);
});

test("Free play preserves a saved score containing a pass after a manual move attempt", async () => {
  const app = await resume("e4 -- Nf3", { mode: "free", line: "" });
  await attemptQuietMove(app, "e7, black pawn", "e5");
  await expectReadOnly(app, "e4 -- Nf3", /stopped at --/i);
  expect(app.shows("label:e4, white pawn")).toBe(true);
  expect(app.shows("label:g1, white knight")).toBe(true);
});

test("A complete FEN and an annotated coordinate opening save the real opponent move once", async () => {
  const app = await resume("", { side: "black", fen: startingFen, line: "1.e2e4!" });
  expectScore(app, "", 0);
  await app.clock!.runFor(500);
  expectScore(app, "e4", 1);
  expect(app.shows("label:e4, white pawn")).toBe(true);
  expect(app.texts()).toContain("Line complete");
});

test("A read-only board can replay an analysis past a pass without changing the score", async () => {
  const app = await resume("e4 -- e5", { mode: "view", fen: startingFields });
  expect(app.shows("label:Chess position: rnbqkbnr/pppppppp/8/4P3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2")).toBe(true);
  expectScore(app, "e4 -- e5", 0);
});
