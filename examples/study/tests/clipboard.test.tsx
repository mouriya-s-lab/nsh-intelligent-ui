import { expect, open, test } from "nsh/test";

test("Copy puts the exact code on the clipboard and briefly shows that the write was requested", async () => {
  const app = await open("./fixtures/Clipboard.tsx", { clock: {} });

  await app.press("label:Copy code");
  expect(app.clipboardItem()).toEqual({ text: "<section>\n\t木 & leaf\n</section>\n" });
  expect(app.texts()).toContain("Copy requested");

  await app.wait(1000);
  expect(app.texts()).toContain("Copy requested");
  await app.wait(500);
  expect(app.texts()).toContain("Copy");
  expect(app.texts()).not.toContain("Copy requested");
});
