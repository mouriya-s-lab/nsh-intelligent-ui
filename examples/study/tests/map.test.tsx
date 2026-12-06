import { expect, open, test } from 'nsh/test'

test('Filtering the map keeps every pin in the chosen category and restores the others when cleared', async () => {
  const app = await open('./fixtures/Map.tsx')
  expect(app.shows('label:Ferry Building')).toBe(true)

  await app.press('label:Filter places')
  await app.press('text:Parks')
  expect(app.shows('label:Golden Gate Park')).toBe(true)
  expect(app.shows('label:Dolores Park')).toBe(true)
  expect(app.shows('label:Ferry Building')).toBe(false)

  await app.press('label:Filter places')
  await app.press('text:All places')
  expect(app.shows('label:Ferry Building')).toBe(true)
  expect(app.shows('label:Golden Gate Park')).toBe(true)
  expect(app.shows('label:Dolores Park')).toBe(true)
})

test('Pressing a pin updates the itinerary and moves selection off the previous pin', async () => {
  const app = await open('./fixtures/Map.tsx')
  expect(app.shows('text:No stop selected')).toBe(true)

  await app.press('label:Golden Gate Park')
  expect(app.shows('text:Next stop: Golden Gate Park')).toBe(true)
  expect(app.accessibility('label:Golden Gate Park')?.selected).toBe(true)

  await app.press('label:Ferry Building')
  expect(app.shows('text:Next stop: Ferry Building')).toBe(true)
  expect(app.accessibility('label:Ferry Building')?.selected).toBe(true)
  expect(app.accessibility('label:Golden Gate Park')?.selected).toBe(false)
})
