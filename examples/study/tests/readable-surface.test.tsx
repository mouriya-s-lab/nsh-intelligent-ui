import { expect, open, test } from "nsh/test";

test("A dark deck keeps its heading and caption readable without changing the page typography", async () => {
  const app = await open("./fixtures/ReadableSurface.tsx");
  const heading = app.spanStyle("text:Study settings");
  const caption = app.spanStyle("text:Options for this deck");
  expect(heading.color).toBe("#111111ff");
  expect(caption.color).toBe("#595959ff");
  expect(heading.fontSize).toBeGreaterThan(caption.fontSize);
  expect(app.spanStyle("text:Japanese vocabulary")).toMatchObject({
    color: "#ffffffff",
    fontSize: heading.fontSize,
    fontWeight: heading.fontWeight,
    lineHeight: heading.lineHeight,
  });
  expect(app.spanStyle("text:Today's practice deck")).toMatchObject({
    color: "#ffffffb8",
    fontSize: caption.fontSize,
    lineHeight: caption.lineHeight,
  });
});

test("Highlighting pronunciations overrides the list surface and type, then restores the explicit text color", async () => {
  const app = await open("./fixtures/ReadableSurface.tsx");
  const list = "label:Pronunciations";
  const word = "label:Pronunciations >> text:benkyō";
  expect(app.spanStyle(word)).toMatchObject({ color: "#bde5ffff", fontSize: 16 });
  await app.press("label:Highlight pronunciations");
  expect(app.spanStyle(word)).toMatchObject({ color: "#ffe89bff", fontSize: 22 });
  expect(app.viewStyle(list)?.backgroundColor).toBe("#493919ff");

  await app.press("label:Highlight pronunciations");
  expect(app.spanStyle(word)).toMatchObject({ color: "#bde5ffff", fontSize: 16 });
  expect(app.viewStyle(list)?.backgroundColor).toBe("#182a35ff");
});
