import { expect, open, test } from "nsh/test";

test("A pasted YouTube Music link shows the lesson player but unrelated and lookalike hosts do not", async () => {
  const app = await open("./fixtures/VideoOrigins.tsx");
  const field = "label:Video link";
  const player = "label:Listening practice";
  const watch = "/watch?v=abcdef12345";

  await app.paste(field, { text: `https://music.youtube.com${watch}` });
  const frame = app.layout(player);
  expect(frame).toMatchObject({ hidden: false, clipped: false });
  expect(frame?.height).toBeGreaterThan(0);

  for (const host of ["lessons.example", "music.youtube.com.example"]) {
    await app.clear(field);
    const url = `https://${host}${watch}`;
    await app.paste(field, { text: url });
    expect(app.value(field)).toBe(url);
    expect(app.layout(player)).toBeNull();
  }
});
