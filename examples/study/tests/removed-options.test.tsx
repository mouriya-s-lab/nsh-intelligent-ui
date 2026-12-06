import { expect, open, test, type App } from "nsh/test";

const course = "label:Course, required";
const evening = "label:Evening session";

async function chooseCourse(app: App, title: string) {
  await app.press(course);
  await app.press(`text:${title}`);
}

test("Removed courses and sessions stay in the draft but cannot be booked until both are replaced", async () => {
  const app = await open("./fixtures/RemovedOptions.tsx");
  await chooseCourse(app, "Verb drills");
  await app.press("label:Morning session");
  expect(app.texts()).toContain("Verb drills");
  expect(app.accessibility("label:Morning session")?.checked).toBe("true");

  await app.press("label:Show next term");
  expect(app.texts()).toContain("Choose a course");
  expect(app.shows("label:Morning session")).toBe(false);
  expect(app.accessibility(evening)?.checked).toBe("false");
  expect(app.texts()).toContain("Draft: verbs / morning");
  expect(app.texts()).toContain("Choice requests: 2");

  await app.press("label:Book session");
  expect(app.storage()).toEqual({});
  expect(app.accessibility(course)?.description).toMatch(/required/i);
  expect(app.accessibility(evening)?.description).toMatch(/required/i);

  await chooseCourse(app, "Kanji practice");
  await app.press("label:Book session");
  expect(app.storage()).toEqual({});
  expect(app.accessibility(course)?.description ?? "").not.toMatch(/required/i);
  expect(app.accessibility(evening)?.description).toMatch(/required/i);

  await app.press(evening);
  await app.press("label:Book session");
  expect(app.count("role:alert")).toBe(0);
  expect(app.texts()).toContain("Draft: kanji / evening");
  expect(app.texts()).toContain("Choice requests: 4");
  expect(Object.values(app.storage()).map(value => JSON.parse(value))).toEqual([
    { course: "kanji", session: "evening" },
  ]);
});

test("A session choice without a handler leaves the required error until a session is accepted", async () => {
  const app = await open("./fixtures/RemovedOptions.tsx");
  await app.press("label:Book session");
  expect(app.accessibility(evening)?.description).toMatch(/required/i);

  await app.press(evening);
  expect(app.accessibility(evening)?.checked).toBe("false");
  expect(app.accessibility(evening)?.description).toMatch(/required/i);
  expect(app.texts()).toContain("Choice requests: 0");
});

test("A course the app declines leaves the placeholder and required error in place", async () => {
  const app = await open("./fixtures/RemovedOptions.tsx");
  await app.press("label:Book session");
  expect(app.accessibility(course)?.description).toMatch(/required/i);

  await chooseCourse(app, "Members seminar");
  expect(app.accessibility(course)?.description).toMatch(/required/i);
  expect(app.texts()).toContain("Choose a course");
  expect(app.texts()).toContain("Draft: none / none");
  expect(app.texts()).toContain("Choice requests: 1");
  expect(app.storage()).toEqual({});
});
