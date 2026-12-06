import { mount, signal, Text, View } from 'nsh'
import { Map, type MapMarkerData } from 'nsh-intelligent-ui'

const stops: readonly MapMarkerData[] = [
  { label: 'Ferry Building', lat: 37.7955, lng: -122.3937, category: 'Landmarks' },
  { label: 'Golden Gate Park', lat: 37.7694, lng: -122.4862, category: 'Parks' },
  { label: 'Unsurveyed stop', lat: 37.8, lng: 200, category: 'Survey sites' },
  { label: 'Dolores Park', lat: 37.7596, lng: -122.4269, category: 'Parks' },
]

function VisitPlanner() {
  const stop = signal('Ferry Building')
  return (
    <View class="flex-1">
      <Map offline markers={stops} selected={stop()} onSelectedChange={stop.set} />
      <Text>{`Next stop: ${stop()}`}</Text>
    </View>
  )
}

mount(VisitPlanner)
