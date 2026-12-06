import { expect, open, test } from 'nsh/test'

test('Counts whole seconds, freezes while paused, and resets to the original duration after resuming', async () => {
  const app = await open('./fixtures/Timer.tsx', { clock: {} })
  const clock = app.clock!

  await app.press('Start')
  await clock.runFor(999)
  expect(app.texts()).toContain('0:04')
  await clock.runFor(1)
  expect(app.texts()).toContain('0:03')

  await app.press('Pause')
  await clock.runFor(3000)
  expect(app.texts()).toContain('0:03')
  await app.press('Resume')
  await clock.runFor(2000)
  expect(app.texts()).toContain('0:01')

  await app.press('Reset')
  expect(app.texts()).toContain('0:04')
  await clock.runFor(2000)
  expect(app.texts()).toContain('0:04')
  expect(app.enabled('Start')).toBe(true)
  await expect(app.press('Reset')).rejects.toMatchObject({ code: 'ERR_NSH_TEST_DISABLED' })
})

test('At zero the round completes and cannot start again until reset', async () => {
  const app = await open('./fixtures/Timer.tsx', { clock: {} })
  const clock = app.clock!

  await app.press('Start')
  await clock.runFor(3000)
  expect(app.texts()).toContain('Round active')
  await clock.runFor(1000)
  expect(app.texts()).toContain('0:00')
  expect(app.texts()).toContain('Round complete')
  await expect(app.press('Start')).rejects.toMatchObject({ code: 'ERR_NSH_TEST_DISABLED' })
  await clock.runFor(3000)
  expect(app.texts()).toContain('0:00')
  expect(app.texts()).toContain('Round complete')

  await app.press('Reset')
  expect(app.texts()).toContain('Round active')
  await app.press('Start')
  await clock.runFor(1000)
  expect(app.texts()).toContain('0:03')
})
