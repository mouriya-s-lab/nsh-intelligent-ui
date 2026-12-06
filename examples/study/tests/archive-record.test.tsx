import { expect, open, test } from "nsh/test";

const fixture = "./fixtures/ArchiveRecord.tsx";
const dates = { acquired: "1880-03-15", review: "2151-04-10", printed: "1790-06-01" };

test("Filing an archive keeps historical and future dates within just the bounds supplied by the app", async () => {
  const app = await open(fixture);
  for (const date of ["Mar 15, 1880", "Apr 10, 2151", "Jun 1, 1790"]) expect(app.texts()).toContain(date);
  await app.press("File record");
  expect(Object.values(app.storage()).map(value => JSON.parse(value))).toEqual([{ ...dates, age: "" }]);
});

test("An optional range on a text field rejects partial numbers before a reader can file the record", async () => {
  const app = await open(fixture);
  const age = "label:Reader age";
  await app.paste(age, { text: "12kg" });
  await app.press("File record");
  expect(app.storage()).toEqual({});
  expect(app.accessibility(age)?.description).toMatch(/number/i);
  await app.clear(age);
  await app.paste(age, { text: "121" });
  await app.press("File record");
  expect(app.storage()).toEqual({});
  expect(app.accessibility(age)?.description).toMatch(/120/);
  await app.clear(age);
  await app.paste(age, { text: "18" });
  await app.press("File record");
  expect(Object.values(app.storage()).map(value => JSON.parse(value))).toEqual([{ ...dates, age: "18" }]);
});
