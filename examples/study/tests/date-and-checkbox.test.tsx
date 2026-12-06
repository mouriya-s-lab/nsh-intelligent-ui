import { expect, open, test } from "nsh/test";

const fixture = "./fixtures/DateAndCheckbox.tsx";
const picker = "label:Accession date, required";
const approval = "label:Archivist approval, required";
const consent = "label:Confirm publication, required";

test("A nonexistent leap day leaves the draft untouched and cannot be filed until corrected", async () => {
  const app = await open(fixture);
  expect(app.texts()).toContain("Select a date");

  await app.press("label:File accession");
  expect(app.storage()).toEqual({});
  expect(app.texts()).toContain("Draft date: 2025-02-29");
  expect(app.accessibility("role:alert")?.name).toMatch(/required/i);

  await app.press("label:Restore archive date");
  expect(app.texts()).toContain("Mar 15, 1880");
  expect(app.count("role:alert")).toBe(0);
  await app.press("label:File accession");
  expect(app.storage()).toEqual({ "accession-1": JSON.stringify({ date: "1880-03-15" }) });
});

test("The advertised 1880 lower bound can be selected and filed but the preceding day cannot", async () => {
  const app = await open(fixture, { platform: "macos" });
  await app.press("label:Restore archive date");
  await app.press(picker);
  expect(app.texts().some(text => text.includes("Mar 14, 1880"))).toBe(true);

  await expect(app.press("text:13")).rejects.toMatchObject({ code: "ERR_NSH_TEST_DISABLED" });
  expect(app.storage()).toEqual({});
  expect(app.enabled("text:14")).toBe(true);
  await app.press("text:14");
  expect(app.storage()).toEqual({ "date-edit-1": "1880-03-14" });
  await app.keyboard.press("escape");
  expect(app.texts()).toContain("Mar 14, 1880");
  await app.press("label:File accession");
  expect(app.storage()).toEqual({
    "date-edit-1": "1880-03-14",
    "accession-1": JSON.stringify({ date: "1880-03-14" }),
  });
});

test("Tapping an externally controlled approval cannot dismiss its required error", async () => {
  const app = await open(fixture);
  await app.press("label:Publish");
  expect(app.accessibility(approval)?.description).toMatch(/required/i);

  await app.press(approval);
  expect(app.accessibility(approval)?.checked).toBe("false");
  expect(app.accessibility(approval)?.description).toMatch(/required/i);
  expect(app.count("role:alert")).toBe(2);
  expect(app.storage()).toEqual({});

  await app.press("label:Import signed approval");
  expect(app.accessibility(approval)?.checked).toBe("true");
  expect(app.accessibility(approval)?.description ?? "").not.toMatch(/required/i);
  expect(app.accessibility(consent)?.description).toMatch(/required/i);
});

test("A rejected publication confirmation stays invalid until the app accepts it", async () => {
  const app = await open(fixture);
  await app.press("label:Publish");
  await app.press(consent);
  expect(app.texts()).toContain("Publication needs the archivist’s approval");
  expect(app.accessibility(consent)?.checked).toBe("false");
  expect(app.accessibility(consent)?.description).toMatch(/required/i);

  await app.press("label:Import signed approval");
  await app.press("label:Publish");
  expect(app.storage()).toEqual({});
  await app.press(consent);
  expect(app.accessibility(consent)?.checked).toBe("true");
  expect(app.count("role:alert")).toBe(0);
  await app.press("label:Publish");
  expect(Object.values(app.storage()).map(value => JSON.parse(value))).toEqual([{ approved: true, confirmed: true }]);
});
