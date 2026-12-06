import { mount, signal, View } from 'nsh'
import { Button, Map, type MapMarkerData, type MapRouteSource } from 'nsh-intelligent-ui'

const stops: readonly MapMarkerData[] = [
  { label: 'Staff entrance', category: 'Early shift', icon: '\u{1F511}', lng: -122.43, lat: 37.77 },
  { label: 'Private depot', category: 'Late shift', icon: '\u{1F4E6}', lng: -122.46, lat: 37.75 },
  { label: 'Unlocated locker', category: 'Early shift', lng: -122.42, lat: 91 },
  { label: 'Records room', category: 'Early shift', icon: '\u{1F4DA}', lng: -122.4, lat: 37.79 },
  { label: 'Night entrance', category: 'Late shift', icon: '\u{1F319}', lng: -122.44, lat: 37.74 },
]

function DispatchMap() {
  const browserDownloads = signal<boolean>()
  const offline = signal(false)
  const provider = signal<MapRouteSource>()
  return (
    <View class="flex-1">
      <Map markers={stops} route allowBrowserNetwork={browserDownloads()} offline={offline()} streetRoute={provider()} />
      <Button label="Allow browser downloads" action={() => browserDownloads.set(true)} />
      <Button label={offline() ? 'Leave offline mode' : 'Work offline'} action={() => offline.set(!offline())} />
      <Button label="Use dispatch router" action={() => provider.set({ baseUrl: 'https://dispatch.example/routing', attribution: 'Dispatch roads' })} />
    </View>
  )
}

mount(DispatchMap)
