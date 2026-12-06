import { Text, View, WebView, cleanup, computed, effect, resource, signal, type JSX, type WebViewRef } from 'nsh'
import { parsePageMessage, type BasemapStatus, type Camera, type HostMessage, type MapTileSource, type ViewerState } from './model'
import { createMapResources } from './providers'

type ViewportProps = {
  state: ViewerState
  tiles?: MapTileSource
  offline: boolean
  initialCamera?: Camera
  onCamera: (value: Camera) => void
  onStatus: (value: BasemapStatus) => void
  onSelect: (ordinal: number) => void
  onCollapse: () => void
  fallback: (reason: string) => JSX.Element
}

type Source = { tiles?: MapTileSource; offline: boolean }
type LocalPage = { kind: 'page'; html: string } | { kind: 'unavailable'; reason: string }
type Display = { kind: 'starting' } | { kind: 'ready' } | { kind: 'unavailable'; reason: string }
type Bridge =
  | { kind: 'mounting' }
  | { kind: 'waiting'; ref: WebViewRef }
  | { kind: 'paired'; ref: WebViewRef; session: string }
  | { kind: 'closed' }

const startupTimeout = 8_000

function Starting() {
  return <View class="absolute inset-0 items-center justify-center bg-background px-3" style={{ pointerEvents: 'none' }}>
    <Text class="text-sm text-muted-foreground" accessibilityLiveRegion="polite">Starting interactive map…</Text>
  </View>
}

function webViewError(code?: string) {
  switch (code) {
    case 'ERR_ACCESS_DENIED': return 'The app has not granted webview access for this map.'
    case 'ERR_FEATURE_UNAVAILABLE_ON_PLATFORM': return 'This platform has no usable web view.'
    case 'ERR_NSH_WEBVIEW_TERMINATED': return 'The map’s web content process stopped.'
    default: return 'The web view could not load the local map viewer.'
  }
}

export function MapViewport(props: ViewportProps) {
  const document = resource(async ({ signal }): Promise<LocalPage | undefined> => {
    function unavailable(reason: string): LocalPage {
      if (!signal.aborted) props.onStatus('unavailable')
      return { kind: 'unavailable', reason }
    }
    try {
      if (!await WebView.available()) return unavailable('This map needs a supported web view and the app’s webview capability.')
      if (signal.aborted) return
      return { kind: 'page', html: (await import('./page.generated')).default }
    } catch {
      return unavailable('The local map viewer could not be opened on this host.')
    }
  })

  const source = computed<Source>(previous => {
    const offline = props.offline
    const tiles = offline ? undefined : props.tiles
    if (previous && previous.offline === offline && previous.tiles?.urlTemplate === tiles?.urlTemplate &&
      previous.tiles?.attribution === tiles?.attribution && Object.is(previous.tiles?.maxZoom, tiles?.maxZoom)) return previous
    return { offline, tiles: tiles && { urlTemplate: tiles.urlTemplate, attribution: tiles.attribution, maxZoom: tiles.maxZoom } }
  })

  function Surface(input: { html: string; source: Source }) {
    const configuration = input.source
    const load = createMapResources(configuration.tiles, configuration.offline)
    const requests = new Map<number, AbortController>()
    const display = signal<Display>({ kind: 'starting' })
    let bridge: Bridge = { kind: 'mounting' }
    let deadline: number | undefined

    function current() {
      return bridge.kind !== 'closed' && source() === configuration
    }

    function close() {
      bridge = { kind: 'closed' }
      clearTimeout(deadline)
      for (const controller of requests.values()) controller.abort()
      requests.clear()
    }

    function fail(reason: string) {
      if (!current()) return
      close()
      display.set({ kind: 'unavailable', reason })
      props.onStatus('unavailable')
    }

    function watchStartup() {
      clearTimeout(deadline)
      deadline = setTimeout(() => fail(bridge.kind === 'paired'
        ? 'The map renderer or its worker did not start.'
        : 'The web view did not connect to the local map viewer.'), startupTimeout)
    }

    function post(message: HostMessage) {
      if (bridge.kind !== 'paired' || message.session !== bridge.session || !current()) return
      try {
        bridge.ref.postMessage(JSON.stringify(message))
      } catch {
        fail('The web view could not deliver a message to the map.')
      }
    }

    async function serve(session: string, id: number, url: string) {
      if (requests.has(id)) return
      const controller = new AbortController()
      requests.set(id, controller)
      let response: HostMessage
      try {
        response = { kind: 'data', session, id, bytes: await load(url, controller.signal) }
      } catch {
        response = { kind: 'error', session, id }
      }
      if (requests.get(id) !== controller) return
      requests.delete(id)
      post(response)
    }

    function receive(raw: string) {
      if (!current() || bridge.kind === 'mounting') return
      const message = parsePageMessage(raw)
      if (!message) return
      if (message.kind === 'hello') {
        if (bridge.kind !== 'waiting') return
        const session = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
        bridge = { kind: 'paired', ref: bridge.ref, session }
        watchStartup()
        post({ kind: 'init', session, state: props.state, camera: props.initialCamera })
        return
      }
      if (bridge.kind !== 'paired' || message.session !== bridge.session) return
      switch (message.kind) {
        case 'select':
          if (props.state.places.some(place => place.ordinal === message.ordinal)) props.onSelect(message.ordinal)
          return
        case 'camera': return props.onCamera(message.camera)
        case 'status':
          clearTimeout(deadline)
          if (display().kind !== 'ready') display.set({ kind: 'ready' })
          return props.onStatus(message.status)
        case 'fatal': return fail(message.reason.trim() || 'The map renderer stopped.')
        case 'collapse':
          if (props.state.expanded) props.onCollapse()
          return
        case 'resource': return void serve(message.session, message.id, message.url)
        case 'cancel':
          requests.get(message.id)?.abort()
          requests.delete(message.id)
          return
      }
    }

    watchStartup()
    cleanup(close)
    effect(() => {
      const state = props.state
      if (bridge.kind === 'paired') post({ kind: 'state', session: bridge.session, state })
    })

    const failure = () => {
      const value = display()
      return value.kind === 'unavailable' ? value.reason : undefined
    }

    return <If when={failure()} else={<>
      <WebView ref={ref => { if (bridge.kind === 'mounting' && current()) bridge = { kind: 'waiting', ref } }}
        incognito allowNavigation={[]} scrollable={false} zoomable={false} html={input.html}
        accessibilityLabel="Interactive map" style={{ flex: 1, width: '100%' }}
        onMessage={({ data }) => receive(data)} onError={({ code }) => fail(webViewError(code))} />
      <If when={display().kind === 'starting'}><Starting /></If>
    </>}>{reason => props.fallback(reason())}</If>
  }

  return <View class="relative w-full flex-1 min-h-0 min-w-0 overflow-hidden">
    <If when={document()} else={<Starting />}>{result => {
      const value = result()
      if (value.kind === 'unavailable') return props.fallback(value.reason)
      return <Each of={[source()]}>{item => <Surface html={value.html} source={item()} />}</Each>
    }}</If>
  </View>
}
