import { expect, open, test, type App } from "nsh/test";

function entries(app: App, list: string, names: RegExp[], button: string) {
  const rows = app.accessibility(`role:list[${list}]`)?.children ?? [];
  expect(rows.map(row => row.role)).toEqual(names.map(() => "group"));
  for (const [index, row] of rows.entries()) {
    expect(row.name).toMatch(names[index]);
    expect(row.children.filter(child => child.role === "button").map(child => child.name)).toContain(button);
  }
  return rows;
}

test("Book a session by its numbered course and time-marked timeline entry", async () => {
  const app = await open("./fixtures/ListEntries.tsx", { platform: "ios" });
  const courses = entries(app, "Courses", [/^1\s+Bird calls\b/, /^2\s+Tree rings\b/], "View sessions");
  await app.press(`role:group[${courses[1].name}] >> role:button[View sessions]`);

  const sessions = entries(app, "Tree rings sessions", [/^09:00\s+Guided practice\b/, /^14:30\s+Guided practice\b/], "Book");
  await app.press(`role:group[${sessions[1].name}] >> role:button[Book]`);
  expect(app.texts()).toContain("Booked Tree rings at 14:30");
});
