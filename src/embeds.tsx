import { appInfo, colorScheme, computed, effect, platform, signal, Text, View, WebView, type WebViewRef } from 'nsh'
import type { Look } from './appearance'

export type HtmlViewProps = Look & {
  html: string
  height?: number
  title?: string
  pending?: boolean
}

export type YouTubeProps = Look & {
  video: string
  title?: string
}

const cdns = 'https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com https://esm.sh'
const contentPolicy = `default-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'; script-src 'unsafe-inline' ${cdns}; style-src 'unsafe-inline' ${cdns}; connect-src ${cdns}; img-src data: blob: ${cdns}; font-src data: ${cdns}; media-src data: blob:`
const viewport = '<meta name="viewport" content="width=device-width,initial-scale=1">'
const measure = `<script>
(() => {
  const root = document.documentElement;
  let sent;
  function report() {
    const height = Math.min(2400, Math.max(80, Math.ceil(root.getBoundingClientRect().height)));
    if (height !== sent) { sent = height; parent.postMessage(height, '*'); }
  }
  addEventListener('load', report);
  if (typeof ResizeObserver === 'function') new ResizeObserver(report).observe(root);
})();
</script>`
const relay = `<script>
addEventListener('message', event => {
  const frame = document.getElementById('content');
  const height = event.data;
  if (frame && event.source === frame.contentWindow && event.origin === 'null' && Number.isInteger(height) && height >= 80 && height <= 2400) {
    window.nsh?.postMessage(String(height));
  }
});
</script>`

function attribute(text: string) {
  return text.replace(/[&"<>]/g, c => c === '&' ? '&amp;' : c === '"' ? '&quot;' : c === '<' ? '&lt;' : '&gt;')
}

function isolatedPage(html: string, scheme: 'light' | 'dark') {
  const guest = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${contentPolicy}; frame-src 'none'"><meta name="referrer" content="no-referrer">${viewport}<style>:root{color-scheme:${scheme}}body{margin:0;font:14px/1.5 system-ui,sans-serif}</style>${measure}${html}`
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${contentPolicy}; frame-src about:"><meta name="referrer" content="no-referrer">${viewport}<style>html,body,iframe{width:100%;height:100%;margin:0;border:0;display:block}body{overflow:hidden}</style>${relay}<iframe id="content" title="Interactive view" sandbox="allow-scripts" allow="camera 'none'; microphone 'none'; geolocation 'none'" referrerpolicy="no-referrer" srcdoc="${attribute(guest)}"></iframe>`
}

function noticeFor(error: { code?: string; message: string }, grant: string) {
  if (error.code === 'ERR_ACCESS_DENIED') return `Web access denied. ${grant}`
  if (error.code === 'ERR_FEATURE_UNAVAILABLE_ON_PLATFORM') return 'This platform has no web view.'
  return error.message || 'The web view could not load.'
}

function Notice(props: { message: string }) {
  return (
    <View class="flex-1 items-center justify-center bg-background px-3">
      <Text class="text-sm text-muted-foreground" accessibilityLiveRegion="polite">{props.message}</Text>
    </View>
  )
}

export function HtmlView(props: HtmlViewProps) {
  const height = signal(360)
  const failed = signal('')
  const page = computed(() => isolatedPage(props.html, colorScheme()))
  function resize(data: string) {
    if (data.length > 4 || !/^\d{2,4}$/.test(data)) return
    const next = Number(data)
    if (next >= 80 && next <= 2400) height.set(next)
  }
  const boxHeight = () => {
    const fixed = props.height
    return fixed !== undefined && fixed > 0 ? Math.min(2400, Math.max(80, fixed)) : height()
  }
  return (
    <View class={`w-full min-w-0 overflow-hidden rounded-lg border border-border bg-background ${props.class ?? ''}`} style={[{ height: boxHeight() }, props.style]}>
      <If when={!props.pending} else={<Notice message="Preparing the interactive view…" />}>
        <WebView
          incognito
          allowNavigation={[]}
          accessibilityLabel={props.title || 'Interactive view'}
          html={page()}
          onMessage={({ data }) => resize(data)}
          onLoadStart={() => failed.set('')}
          onLoad={() => failed.set('')}
          onError={e => failed.set(noticeFor(e, 'Inline HTML needs the webview capability.'))}
          style={{ flex: 1, display: failed() ? 'none' : 'flex' }}
        />
        <If when={failed()}>{message => <Notice message={message()} />}</If>
      </If>
    </View>
  )
}

const playerHost = 'www.youtube-nocookie.com'
const playerHosts = [playerHost]
const idPattern = /^[A-Za-z0-9_-]{11}$/

function videoSource(video: string) {
  const value = video.trim()
  let id: string | null = value
  if (!idPattern.test(id)) {
    const url = URL.parse(value.includes('://') ? value : `https://${value.replace(/^\/\//, '')}`)
    if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password || url.port) return null
    if (url.hostname === 'youtu.be') id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null
    else if (/^(?:(?:www|m|music)\.)?youtube\.com$/.test(url.hostname) || url.hostname === playerHost || url.hostname === 'youtube-nocookie.com') {
      id = url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:embed|shorts)\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null
    } else return null
    if (!id || !idPattern.test(id)) return null
  }
  return `https://${playerHost}/embed/${id}`
}

function Player(props: { src: string; title: string }) {
  const web = platform.os === 'web'
  const failed = signal('')
  let player!: WebViewRef
  if (!web) {
    const id = appInfo().id
    if (!id || !/^[a-z\d_-]+(?:\.[a-z\d_-]+)*$/i.test(id)) return <Notice message="YouTube needs the app’s identifier in nsh.json to identify this player." />
    const headers = { Referer: `https://${id.toLowerCase()}/` }
    effect(() => player.load({ src: props.src, headers }))
  }
  return (
    <View class="flex-1">
      <WebView
        ref={node => { player = node }}
        incognito
        allowNavigation={playerHosts}
        src={web ? props.src : undefined}
        accessibilityLabel={props.title}
        scrollable={false}
        onLoadStart={() => failed.set('')}
        onLoad={() => failed.set('')}
        onError={e => failed.set(noticeFor(e, `YouTube needs ${playerHost} in capabilities.webview.hosts.`))}
        style={{ flex: 1, display: failed() ? 'none' : 'flex' }}
      />
      <If when={failed()}>{message => <Notice message={message()} />}</If>
    </View>
  )
}

export function YouTube(props: YouTubeProps) {
  const source = computed(() => videoSource(props.video))
  return (
    <If when={source()}>
      {src => (
        <View class={`w-full overflow-hidden rounded-lg bg-black ${props.class ?? ''}`} style={[{ aspectRatio: 16 / 9 }, props.style]}>
          <Player src={src()} title={props.title || 'YouTube video'} />
        </View>
      )}
    </If>
  )
}
