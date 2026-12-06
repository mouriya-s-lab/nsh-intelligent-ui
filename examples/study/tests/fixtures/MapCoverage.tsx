import { mount, signal, View } from 'nsh'
import { Button, Map, MapMarker, type MapMarkerData } from 'nsh-intelligent-ui'

const station: MapMarkerData = { label: 'Tide station', lat: 0, lng: -108 }

function Survey() {
  const stations = signal<readonly MapMarkerData[]>()
  const proposed = signal<string>()
  const assigned = signal<string>()
  return (
    <View class="flex-1">
      <View role="group" accessibilityLabel="Available stations">
        <MapMarker {...station} onSelectedChange={label => stations.set([{ ...station, label }])} />
      </View>
      <Map offline markers={stations()} selected={assigned()} onSelectedChange={proposed.set} />
      <If when={proposed()}>{label => (
        <Button label={`Assign ${label()}`} action={() => assigned.set(label())} />
      )}</If>
    </View>
  )
}

mount(Survey)
