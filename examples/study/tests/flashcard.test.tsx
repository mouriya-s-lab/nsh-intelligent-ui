import { expect, open, test } from "nsh/test";

test("A learner can reveal the meaning and return to the word and its hint", async () => {
  const app = await open("../App.tsx", { reducedMotion: true });
  const word = "木漏れ日";
  const hint = "Tap to reveal the meaning";
  const meaning = "Sunlight filtering through leaves";
  const visibleText = () => [word, hint, meaning].filter(text => app.layout(`text:${text}`)?.hidden === false);

  expect(visibleText()).toEqual([word, hint]);
  await app.press(`text:${hint}`);
  expect(visibleText()).toEqual([meaning]);
  await app.press(`text:${meaning}`);
  expect(visibleText()).toEqual([word, hint]);
});
