import { expect, open, test } from "nsh/test";

test("Unsubmitted edits update the preview and loading a sample replaces the title and audience", async () => {
  const app = await open("./fixtures/Fields.tsx");

  await app.type("label:Deck title", "Verbs");
  expect(app.texts()).toContain("Preview: Verbs (private)");

  await app.press("label:Study group");
  expect(app.texts()).toContain("Preview: Verbs (group)");
  expect(app.accessibility("label:Study group")?.checked).toBe("true");

  await app.press("label:Load sample");
  expect(app.value("label:Deck title")).toBe("Kanji");
  expect(app.accessibility("label:Only me")?.checked).toBe("true");
  expect(app.accessibility("label:Study group")?.checked).toBe("false");
});

test("Sharing is blocked for a private deck and runs once when the audience allows it", async () => {
  const app = await open("./fixtures/Fields.tsx");

  await expect(app.press("label:Share deck")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
  expect(app.texts()).toContain("Shares: 0");

  await app.press("label:Study group");
  await app.press("label:Share deck");
  expect(app.texts()).toContain("Shares: 1");
});
