import { mount, signal, Text, View } from 'nsh'
import { Map, type MapMarkerData } from 'nsh-intelligent-ui'

const stops: readonly MapMarkerData[] = [
  { label: 'Golden Gate Park', lat: 37.7694, lng: -122.4862, category: 'Parks' },
  { label: 'Dolores Park', lat: 37.7596, lng: -122.4269, category: 'Parks' },
  { label: 'Ferry Building', lat: 37.7955, lng: -122.3937, category: 'Landmarks' },
]

function VisitPlanner() {
  const stop = signal<string>()
  return (
    <View class="flex-1">
      <Map markers={stops} selected={stop()} onSelectedChange={stop.set} />
      <Text>{stop() ? `Next stop: ${stop()}` : 'No stop selected'}</Text>
    </View>
  )
}

mount(VisitPlanner)
