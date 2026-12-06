import { expect, open, test, type App } from 'nsh/test'

const list = 'label:Places list'

function expectStops(app: App, stops: readonly (readonly [string, number])[]) {
  const rows = app.accessibility(`${list} >> role:list`)?.children
  expect(rows?.map(row => row.name)).toEqual(stops.map(([name]) => name))
  for (const [name, ordinal] of stops) {
    expect(app.shows(`${list} >> role:button[${name}] >> text:${ordinal}`)).toBe(true)
  }
}

test('Filtering and clearing the places list preserves valid stops and their original numbers', async () => {
  const app = await open('./fixtures/Map.tsx', { clock: {} })
  await app.waitFor(list, { timeout: 12_000 })
  const parks = [['Golden Gate Park', 2], ['Dolores Park', 4]] as const
  const all = [['Ferry Building', 1], ...parks] as const
  expectStops(app, all)

  await app.press('label:Filter places')
  expect(app.shows('text:Landmarks')).toBe(true)
  expect(app.shows('text:Survey sites')).toBe(false)
  await app.press('text:Parks')
  expectStops(app, parks)

  await app.press('label:Filter places')
  await app.press('text:All places')
  expectStops(app, all)
})

test('Choosing a stop in the expanded places list closes the dialog and changes the itinerary', async () => {
  const app = await open('./fixtures/Map.tsx', { clock: {} })
  await app.waitFor(list, { timeout: 12_000 })
  expect(app.accessibility(`${list} >> label:Ferry Building`)?.selected).toBe(true)

  await app.press('label:Expand map')
  const dialog = 'role:dialog[Expanded map]'
  await app.waitFor(`${dialog} >> ${list}`, { timeout: 12_000 })
  await app.press(`${dialog} >> ${list} >> label:Golden Gate Park`)

  expect(app.shows(dialog)).toBe(false)
  expect(app.texts()).toContain('Next stop: Golden Gate Park')
  await app.waitFor(list, { timeout: 12_000 })
  expect(app.accessibility(`${list} >> label:Golden Gate Park`)?.selected).toBe(true)
  expect(app.accessibility(`${list} >> label:Ferry Building`)?.selected).toBe(false)
})
