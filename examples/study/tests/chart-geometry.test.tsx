import { expect, open, test, type App } from "nsh/test";

const openReport = () => open("./fixtures/ChartGeometry.tsx", { platform: "macos", width: 360, height: 880 });
const pie = "label:pie chart: Amount by Source";
const scatter = "label:Scatter chart, Queue time, Network transit, Database query, Payment authorization, Checkout processing by Timestamp";

function bounds(app: App, selector: string) {
  const box = app.layout(selector);
  if (!box) throw new Error(`No layout for ${selector}`);
  return box;
}

test("pie legend and slice readouts exclude refunds and hidden revenue from the distribution", async () => {
  const app = await openReport();
  expect(app.shows("label:Subscriptions: 60.0%")).toBe(true);
  expect(app.shows("label:Workshops: 40.0%")).toBe(true);
  expect(app.accessibility("label:Refunds: Not plotted")?.disabled).toBe(true);

  await app.press("text:Subscriptions");
  expect(app.accessibility("label:Subscriptions: Hidden")?.pressed).toBe("false");
  await app.hover(pie);
  expect(app.accessibility(pie)?.value).toBe("Workshops: 100.0%");
  expect(app.shows("label:Workshops: 100.0%")).toBe(true);

  await app.press("label:Show amounts");
  expect(app.accessibility("label:Subscriptions: 60")?.pressed).toBe("false");
  expect(app.accessibility("label:Refunds: -20")?.disabled).toBe(true);
});

test("adjacent safe timestamps occupy distinct scatter positions at the same measured value", async () => {
  const app = await openReport();
  const ticks = app.texts().filter(text => Number(text) >= 1e15);
  const first = ticks[0];
  const last = ticks.at(-1);
  expect([Number(first), Number(last)]).toEqual([1e15, 1e15 + 1]);
  const firstTick = bounds(app, `text:${first}`);
  expect(bounds(app, `text:${last}`).x).toBeGreaterThan(firstTick.x + firstTick.width);

  await app.press("label:Earlier window");
  await app.hover(scatter);
  expect(app.accessibility(scatter)?.value).toBe("Queue time\nTimestamp: 1000000000000000\nQueue time: 15");
  await app.press("label:Later window");
  await app.hover(scatter);
  expect(app.accessibility(scatter)?.value).toBe("Queue time\nTimestamp: 1000000000000001\nQueue time: 15");
});

test("expanding a multirow legend preserves the requested scatter plot height", async () => {
  const app = await openReport();
  const collapsedHeight = bounds(app, scatter).height;
  const more = app.texts().find(text => /^\d+ more$/.test(text));
  if (!more) throw new Error("The chart has no collapsed series");
  await app.press(`label:${more}`);
  expect(bounds(app, "label:Checkout processing").y).toBeGreaterThan(bounds(app, "label:Queue time").y);
  expect([collapsedHeight, bounds(app, scatter).height]).toEqual([180, 180]);
});
