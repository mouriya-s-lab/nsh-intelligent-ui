import { expect, open, test, type App, type StubResponse } from 'nsh/test'

const earlyRoute = '/route/v1/driving/-122.43,37.77;-122.4,37.79?overview=full&geometries=geojson&steps=false'
const lateRoute = '/route/v1/driving/-122.46,37.75;-122.44,37.74?overview=full&geometries=geojson&steps=false'
const osrmEarly = `https://router.project-osrm.org${earlyRoute}`
const dispatchEarly = `https://dispatch.example/routing${earlyRoute}`
const dispatchLate = `https://dispatch.example/routing${lateRoute}`

const direct = 'Direct connections · not for navigation'
const osrmDriving = 'Driving route · OSRM · © OpenStreetMap contributors'
const dispatchDriving = 'Driving route · Dispatch roads'

function lineString(coordinates: readonly [number, number][]): StubResponse {
  return { body: { code: 'Ok', routes: [{ geometry: { type: 'LineString', coordinates } }] } }
}

const earlyStreets = lineString([[-122.43, 37.77], [-122.43, 37.79], [-122.4, 37.79]])

function openDispatch(network: Record<string, StubResponse>) {
  return open('./fixtures/MapRouting.tsx', { platform: 'web', clock: {}, network })
}

async function filterPlaces(app: App, category: string) {
  await app.press('label:Filter places')
  await app.press(`text:${category}`)
}

function expectOnlyGets(app: App, ...urls: string[]) {
  expect(app.requests().map(({ method, url, body }) => [method, url, body ?? null])).toEqual(
    urls.map(url => ['GET', url, null]),
  )
}

test('Browser routes are direct by default; opting in sends only the visible, valid stop coordinates to the OSRM fixture', async () => {
  const app = await openDispatch({ [osrmEarly]: earlyStreets })
  await filterPlaces(app, 'Early shift')
  await app.clock!.runFor(2000)
  expect(app.requests()).toEqual([])
  expect(app.texts()).toContain('Browser map data is off by default · no external downloads')
  expect(app.texts()).toContain(direct)

  await app.press('Allow browser downloads')
  await app.waitFor(`text:${osrmDriving}`)
  expectOnlyGets(app, osrmEarly)
  expect(app.texts()).not.toContain(direct)
})

test('Offline overrides browser permission; leaving offline mode allows the custom routing fixture to supply the driving readout', async () => {
  const app = await openDispatch({ [dispatchEarly]: earlyStreets })
  await filterPlaces(app, 'Early shift')
  await app.press('Use dispatch router')
  await app.press('Work offline')
  await app.press('Allow browser downloads')
  await app.clock!.runFor(2000)
  expect(app.requests()).toEqual([])
  expect(app.texts()).toContain('Offline mode · no external downloads')
  expect(app.texts()).toContain(direct)

  await app.press('Leave offline mode')
  await app.waitFor(`text:${dispatchDriving}`)
  expectOnlyGets(app, dispatchEarly)
})

const failures: readonly [string, StubResponse][] = [
  ['contains an out-of-range bend', lineString([[-122.46, 37.75], [-122.46, 91], [-122.44, 37.74]])],
  ['rejects the request', { error: 'Connection reset' }],
]

for (const [failure, response] of failures) {
  test(`Changing categories drops the previous driving readout and stays direct when the new fixture ${failure}`, async () => {
    const app = await openDispatch({ [dispatchEarly]: earlyStreets, [dispatchLate]: response })
    await filterPlaces(app, 'Early shift')
    await app.press('Use dispatch router')
    await app.press('Allow browser downloads')
    await app.waitFor(`text:${dispatchDriving}`)

    await filterPlaces(app, 'Late shift')
    expect(app.texts()).not.toContain(dispatchDriving)
    expect(app.texts()).toContain(`${direct} · loading driving route`)
    await app.waitFor(`text:${direct} · driving route unavailable`)
    expect(app.texts()).not.toContain(dispatchDriving)
    expectOnlyGets(app, dispatchEarly, dispatchLate)
  })
}

const unavailable = `${direct} · driving route unavailable`
const elevationBends = [
  ['accepts mixed 2D and 3D positions above and below sea level', '[-122.42,37.78,-430.5]', osrmDriving],
  ['rejects a height supplied as a numeric string', '[-122.42,37.78,"120"]', unavailable],
  ['rejects a null height', '[-122.42,37.78,null]', unavailable],
  ['rejects a height that overflows a finite number', '[-122.42,37.78,1e309]', unavailable],
  ['rejects a nonnumeric longitude despite a valid height', '["-122.42",37.78,120]', unavailable],
  ['rejects longitude below -180 despite a valid height', '[-180.01,37.78,120]', unavailable],
  ['rejects latitude above 90 despite a valid height', '[-122.42,90.01,120]', unavailable],
  ['rejects a fourth ordinate', '[-122.42,37.78,120,0]', unavailable],
] as const

for (const [scenario, bend, readout] of elevationBends) {
  test(`Driving route elevation: ${scenario}`, async () => {
    const body = `{"code":"Ok","routes":[{"geometry":{"type":"LineString","coordinates":[
      [-122.43,37.77], ${bend}, [-122.4,37.79,2850.25]
    ]}}]}`
    const app = await openDispatch({ [osrmEarly]: { headers: { 'content-type': 'application/json' }, body } })
    await filterPlaces(app, 'Early shift')
    await app.press('Allow browser downloads')
    await app.waitFor(`text:${readout}`)
  })
}
