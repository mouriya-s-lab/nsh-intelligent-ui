import { mount, signal, View } from 'nsh'
import { Text, Timer } from 'nsh-intelligent-ui'

function Round() {
  const seconds = signal(4)
  return (
    <View>
      <Timer seconds={seconds()} onChange={seconds.set} label="Round timer" />
      <Text text={seconds() === 0 ? 'Round complete' : 'Round active'} />
    </View>
  )
}

mount(Round)
