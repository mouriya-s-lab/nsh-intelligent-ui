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

test("Reading ink follows the last nonempty background in nested styles and restores with the day palette", async () => {
  const app = await open("./fixtures/ReadableSurface.tsx", { height: 1080 });
  const palette = () => ({
    heading: app.spanStyle("text:Reading passage").color,
    caption: app.spanStyle("text:Listen before repeating").color,
    note: app.spanStyle("text:Teacher’s note").color,
    accent: app.spanStyle("text:Pitch accent"),
  });
  const day = {
    heading: "#0d0d0dff", caption: "#0d0d0db8", note: "#a86330ff",
    accent: { color: "#8b435cff", fontSize: 15 },
  };
  expect(palette()).toMatchObject(day);
  await app.press("label:Use night reading colors");
  expect(palette()).toMatchObject({
    heading: "#ffffffff", caption: "#ffffffb8", note: "#a86330ff",
    accent: { color: "#fee0a1ff", fontSize: 20 },
  });
  await app.press("label:Use night reading colors");
  expect(palette()).toMatchObject(day);
});

test("A canvas answer card resets the dark deck’s ink while a transparent footer inherits it", async () => {
  const app = await open("./fixtures/ReadableSurface.tsx");
  expect(app.spanStyle("text:Answer card").color).toBe("#0d0d0dff");
  expect(app.spanStyle("text:Read the translation").color).toBe("#0d0d0db8");
  expect(app.spanStyle("text:Deck footer").color).toBe("#ffffffff");
  expect(app.spanStyle("text:Shared with your class").color).toBe("#ffffffb8");
});

function openListeningDesk() {
  return open("./fixtures/ReadableSurface.tsx", { height: 1200, host: { params: { page: "listening" } } });
}

test("Changing the player finish updates the title and shaded replay cue without recoloring a pitch mark", async () => {
  const app = await openListeningDesk();
  const ink = () => ({
    title: app.spanStyle("text:Listen").color,
    cue: app.spanStyle("text:Replay the phrase").color,
    mark: app.spanStyle("text:Pitch mark").color,
  });
  const clear = { title: "#ffffffff", cue: "#ffffffb8", mark: "#be652bff" };
  expect(ink()).toEqual(clear);
  await app.press("label:Frosted");
  expect(ink()).toEqual({ ...clear, title: "#0d0d0dff" });
  await app.press("label:Solid white");
  expect(ink()).toEqual({ ...clear, title: "#0d0d0dff", cue: "#0d0d0db8" });
  await app.press("label:Clear");
  expect(ink()).toEqual(clear);
});

test("The notebook and its cards use their own paper beneath highlights and tracing sheets", async () => {
  const app = await openListeningDesk();
  expect(app.spanStyle("text:Practice notebook").color).toBe("#ffffffff");
  expect(app.spanStyle("text:Transcript").color).toBe("#ffffffff");
  expect(app.spanStyle("text:Selected phrase").color).toBe("#0d0d0db8");
  expect(app.spanStyle("text:Translation").color).toBe("#0d0d0dff");

  await app.press("label:Use tracing paper");
  expect(app.spanStyle("text:Practice notebook").color).toBe("#0d0d0dff");
  expect(app.spanStyle("text:Translation").color).toBe("#ffffffff");
});

test("Tinted cover credits retain their ink until an opaque liner supplies fresh paper", async () => {
  const app = await openListeningDesk();
  expect(app.spanStyle("text:Audio introduction").color).toBe("#ffffffff");
  expect(app.spanStyle("text:Cover notes").color).toBe("#ffffffff");
  expect(app.spanStyle("text:Printed liner notes").color).toBe("#0d0d0dff");
});
