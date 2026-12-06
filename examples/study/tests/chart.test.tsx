import { expect, open, test } from "nsh/test";

test("hiding a grouped bar series rescales the axis and removes it from the hovered category", async () => {
  const app = await open("./fixtures/Chart.tsx", { platform: "macos" });
  const grouped = "label:bar chart by Shift: Intake, Adjustment";
  const adjusted = "label:bar chart by Shift: Adjustment";

  expect(app.texts()).toContain("80");
  await app.hover(grouped);
  expect(app.accessibility(grouped)?.value).toBe("Noon\nIntake: 60\nAdjustment: -8");

  await app.press("label:Intake");
  expect(app.texts()).not.toContain("80");
  await app.hover(adjusted);
  expect(app.accessibility(adjusted)?.value).toBe("Noon\nAdjustment: -8");

  await app.press("label:Adjustment");
  expect(app.accessibility("label:Adjustment")?.pressed).toBe("true");
  await app.press("label:Intake");
  expect(app.texts()).toContain("80");
});

test("scatter hover reads the sampled coordinates and stops reporting a hidden series", async () => {
  const app = await open("./fixtures/Chart.tsx", { platform: "macos" });
  await app.press("label:Samples");
  const both = "label:Scatter chart, Response, Baseline by Minute";
  const baseline = "label:Scatter chart, Baseline by Minute";

  await app.hover(both);
  expect(app.accessibility(both)?.value).toBe("Response\nMinute: 15\nResponse: 20");
  await app.press("label:Response");
  await app.hover(baseline);
  expect(app.accessibility(baseline)?.value ?? "").toBe("");
  await app.press("label:Response");
  await app.hover(both);
  expect(app.accessibility(both)?.value).toBe("Response\nMinute: 15\nResponse: 20");
});

test("donut percentages use the selected measure and the total of the remaining slices", async () => {
  const app = await open("./fixtures/Chart.tsx");
  await app.press("label:Study time");
  expect(app.shows("label:Seminar: 33.3%")).toBe(true);
  expect(app.shows("label:Lab: 16.7%")).toBe(true);

  await app.press("text:Reading");
  expect(app.shows("label:Seminar: 66.7%")).toBe(true);
  expect(app.shows("label:Lab: 33.3%")).toBe(true);

  await app.press("label:Clear rows");
  expect(app.shows("text:Lab")).toBe(false);
  expect(app.shows("label:donut chart: Hours by Course")).toBe(false);
  await app.press("label:Study time");
  expect(app.shows("label:Lab: 16.7%")).toBe(true);
});
