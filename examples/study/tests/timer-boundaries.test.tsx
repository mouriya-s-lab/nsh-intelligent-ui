import { expect, open, test } from 'nsh/test'

function openRound(savedDuration: string) {
  return open('./fixtures/TimerBoundaries.tsx', {
    clock: {}, storage: { 'round-duration': savedDuration },
  })
}

for (const [saved, seconds] of [['unknown', 'NaN'], ['-1', '-1']]) {
  test(`Loading ${seconds} during a countdown preserves the app's value instead of writing a completion`, async () => {
    const app = await openRound(saved)
    const clock = app.clock!
    await app.press('Start')
    await clock.runFor(1000)
    expect(app.texts()).toContain('Round seconds: 2; timer updates: 1')

    await app.press('Load saved duration')
    await clock.runFor(2000)
    expect(app.texts()).toContain(`Round seconds: ${seconds}; timer updates: 1`)
    expect(app.accessibility('role:timer')?.value).toBe('Unavailable')
    await expect(app.press('Start')).rejects.toMatchObject({ code: 'ERR_NSH_TEST_DISABLED' })
    await expect(app.press('Reset')).rejects.toMatchObject({ code: 'ERR_NSH_TEST_DISABLED' })
  })
}

test('Locking the controls lets the round finish once and distinguishes zero from an unreadable next duration', async () => {
  const app = await openRound('unknown')
  const clock = app.clock!
  await app.press('Start')
  await app.press('Lock timer controls')
  await expect(app.press('Pause')).rejects.toMatchObject({ code: 'ERR_NSH_TEST_DISABLED' })
  await expect(app.press('Reset')).rejects.toMatchObject({ code: 'ERR_NSH_TEST_DISABLED' })

  await clock.runFor(1000)
  expect(app.texts()).toContain('Round seconds: 2; timer updates: 1')
  await clock.runFor(3000)
  expect(app.texts()).toContain('Round seconds: 0; timer updates: 3')
  expect(app.accessibility('role:timer')?.value).toBe('0:00')

  await app.press('Load saved duration')
  expect(app.texts()).toContain('Round seconds: NaN; timer updates: 3')
  expect(app.accessibility('role:timer')?.value).toBe('Unavailable')
})
