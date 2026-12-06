import { mount, signal, Storage, Text, View } from 'nsh'
import { Button, Timer } from 'nsh-intelligent-ui'

function PracticeRound() {
  const seconds = signal(3)
  const locked = signal(false)
  const ticks = signal(0)

  function acceptTick(next: number) {
    seconds.set(next)
    ticks.update(count => count + 1)
  }

  async function loadDuration() {
    const saved = await Storage.getItem('round-duration')
    if (saved !== null) seconds.set(Number(saved))
  }

  return (
    <View>
      <Timer label="Round timer" seconds={seconds()} disabled={locked()} onChange={acceptTick} />
      <Button label="Load saved duration" action={loadDuration} />
      <Button label="Lock timer controls" action={() => locked.set(true)} />
      <Text>{`Round seconds: ${seconds()}; timer updates: ${ticks()}`}</Text>
    </View>
  )
}

mount(PracticeRound)
