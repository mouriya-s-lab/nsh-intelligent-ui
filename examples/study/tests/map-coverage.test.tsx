import { expect, open, test } from 'nsh/test'

test('A standalone station joins the empty survey list but its proposed assignment needs approval', async () => {
  const app = await open('./fixtures/MapCoverage.tsx', { clock: {} })
  const list = 'label:Places list'
  const marker = 'role:group[Available stations] >> role:button[Tide station]'
  const row = `${list} >> role:button[Tide station]`
  const details = 'label:Map details >> text:Tide station · 0.0000°, -108.0000°'
  await app.waitFor(list, { timeout: 12_000 })
  expect(app.shows('label:Map details >> text:No places to show')).toBe(true)
  expect(app.accessibility(marker)?.selected).toBe(false)

  await app.press(marker)
  expect(app.accessibility(marker)?.selected).toBe(true)
  expect(app.shows('text:No places to show')).toBe(false)
  expect(app.accessibility(row)?.selected).toBe(false)

  await app.press(row)
  expect(app.shows('role:button[Assign Tide station]')).toBe(true)
  expect(app.accessibility(row)?.selected).toBe(false)
  expect(app.shows(details)).toBe(false)

  await app.press('role:button[Assign Tide station]')
  expect(app.accessibility(row)?.selected).toBe(true)
  expect(app.shows(details)).toBe(true)
})
