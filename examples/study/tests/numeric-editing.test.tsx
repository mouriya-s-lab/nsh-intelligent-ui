import { expect, open, test } from "nsh/test";

const fixture = "./fixtures/NumericEditing.tsx";
const goal = "label:Review goal";
const batch = "label:Batch size";
const save = "label:Save plan";

test("A numeric text goal rejects 12kg and submits a complete grouped value unchanged", async () => {
  const app = await open(fixture);
  await app.paste(goal, { text: "12kg" });
  await app.press(save);
  expect(app.storage()).toEqual({});
  expect(app.value(goal)).toBe("12kg");
  expect(app.accessibility(goal)?.description).toMatch(/number/i);

  await app.clear(goal);
  await app.paste(goal, { text: "1,250.50" });
  await app.press(save);
  expect(Object.values(app.storage()).map((value) => JSON.parse(value))).toEqual([{ goal: "1,250.50", batchSize: null }]);
  expect(app.count("role:alert")).toBe(0);
});

test("A comma alone is an editable draft, not a zero; a grouped batch size commits once", async () => {
  const app = await open(fixture);
  await app.paste(batch, { text: "," });
  expect(app.value(batch)).toBe(",");
  expect(app.texts()).toContain("Batch: unset; edits: 0");

  await app.paste(goal, { text: "10" });
  expect(app.value(batch)).toBe("");
  await app.paste(batch, { text: "1,250" });
  expect(app.value(batch)).toBe("1,250");
  expect(app.texts()).toContain("Batch: 1250; edits: 1");
  await app.press(save);
  expect(Object.values(app.storage()).map((value) => JSON.parse(value))).toEqual([{ goal: "10", batchSize: 1250 }]);
});

test("An incomplete batch cannot submit the previous value until leaving the editor restores it", async () => {
  const app = await open(fixture);
  await app.paste(batch, { text: "24" });
  await app.type(batch, "e");
  expect(app.value(batch)).toBe("24e");
  expect(app.texts()).toContain("Batch: 24; edits: 1");
  await app.press(save);
  expect(app.storage()).toEqual({});
  expect(app.accessibility(batch)?.description).toMatch(/number/i);
  expect(app.value(batch)).toBe("24e");

  await app.paste(goal, { text: "48" });
  expect(app.value(batch)).toBe("24");
  expect(app.count("role:alert")).toBe(0);
  await app.press(save);
  expect(Object.values(app.storage()).map((value) => JSON.parse(value))).toEqual([{ goal: "48", batchSize: 24 }]);
  expect(app.texts()).toContain("Batch: 24; edits: 1");
});

test("A rejected text correction preserves the plan's original input and validation error", async () => {
  const app = await open(fixture);
  await app.paste(goal, { text: "-" });
  await app.press("label:Lock plan");
  await app.press(save);
  expect(app.accessibility(goal)?.description).toMatch(/number/i);

  await app.type(goal, "7");
  expect(app.texts()).toContain("Goal: -; edits: 2");
  expect(app.value(goal)).toBe("-");
  expect(app.accessibility(goal)?.description).toMatch(/number/i);
  expect(app.storage()).toEqual({});
});

test("A rejected batch correction keeps its error and restores the original value after an incomplete edit", async () => {
  const app = await open(fixture);
  await app.paste(batch, { text: "0" });
  await app.press("label:Lock plan");
  await app.press(save);
  expect(app.accessibility(batch)?.description).toMatch(/at least 1/i);

  await app.type(batch, "8");
  expect(app.texts()).toContain("Batch: 0; edits: 2");
  expect(app.value(batch)).toBe("0");
  expect(app.accessibility(batch)?.description).toMatch(/at least 1/i);
  await app.type(batch, "e");
  expect(app.value(batch)).toBe("0e");
  expect(app.accessibility(batch)?.description).toMatch(/number/i);

  await app.paste(goal, { text: "12" });
  expect(app.value(batch)).toBe("0");
  expect(app.accessibility(batch)?.description).toMatch(/at least 1/i);
  expect(app.texts()).toContain("Batch: 0; edits: 2");
  await app.press(save);
  expect(app.storage()).toEqual({});
});
