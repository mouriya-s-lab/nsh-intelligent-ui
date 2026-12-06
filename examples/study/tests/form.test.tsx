import { expect, open, test } from "nsh/test";

test("A draft can be previewed, but registration requires a valid email and submits the repaired values once", async () => {
  const app = await open("./fixtures/Form.tsx");
  const email = "label:Contact email";

  await app.press("label:Preview");
  expect(app.texts()).toContain("Draft for ada");
  expect(app.count("role:alert")).toBe(0);

  await app.press("label:Register");
  expect(app.accessibility("role:alert")?.name).toMatch(/email/i);
  expect(app.accessibility(email)?.description).toMatch(/email/i);
  expect(app.storage()).toEqual({});

  await app.type(email, "@example.org");
  await app.press("label:Register");
  expect(Object.values(app.storage()).map((value) => JSON.parse(value))).toEqual([
    { email: "ada@example.org", reminders: false },
  ]);
  expect(app.count("role:alert")).toBe(0);
  expect(app.accessibility(email)?.description ?? "").not.toMatch(/email/i);
});
