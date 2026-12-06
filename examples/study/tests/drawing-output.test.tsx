import { expect, open, test } from "nsh/test";

test("enlarging and restoring a drawing uses the last active nested size", async () => {
  const app = await open("./fixtures/DrawingOutput.tsx");
  const indicator = "label:Availability indicator";

  expect(app.layout(indicator)).toMatchObject({ width: 80, height: 80 });
  await app.press("label:Enlarge indicator");
  expect(app.layout(indicator)).toMatchObject({ width: 160, height: 160 });
  await app.press("label:Restore indicator size");
  expect(app.layout(indicator)).toMatchObject({ width: 80, height: 80 });
});
