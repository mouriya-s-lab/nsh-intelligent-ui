# nsh-intelligent-ui

[Open Intelligent UI](https://github.com/thesysdev/open-intelligent-ui) components for [Native Shell](https://nsh.dev/docs/nshm/#a-tsx-nshm). Install the TSX module in an NSH app; no React renderer or model API key is required.

```sh
nsh add github:mouriya-s-lab/nsh-intelligent-ui
```

```tsx
import { mount, signal } from "nsh";
import { Card, Checkbox, Text } from "nsh-intelligent-ui";

function ReviewCard() {
  const done = signal(false);
  return (
    <Card gap={3}>
      <Checkbox label="Reviewed" checked={done()} onChange={done.set} />
      <Text text={done() ? "Review complete" : "Awaiting review"} />
    </Card>
  );
}

mount(ReviewCard);
```

[Open the Web gallery](https://mouriya-s-lab.github.io/nsh-intelligent-ui/) to try all nine component groups without installing NSH or configuring an API key. Each group links to its [TSX example](gallery/sections) and displays the library’s host-specific notes. For local use, run `nsh run --target web` in [`gallery`](gallery).

For a smaller starting point, [`examples/study`](examples/study) combines a flashcard and timer; [`examples/itinerary`](examples/itinerary) connects map selection to application state. To use the checkout in another application, run `nsh add --path /path/to/nsh-intelligent-ui` from that application.

## Coverage and host requirements

The package includes the 55 components in the upstream base registry and both five-component coach extensions. [`componentGroups` and `componentNotes`](src/catalog.ts) list their names and host-specific differences. Components accept native `class` and `style`; controlled inputs report edits to the application’s signal. `Form.onSubmit` delivers values to your application, not to a built-in chat service.

| Feature | Consumer requirement |
| --- | --- |
| Street maps and routes | MapLibre needs an inline WebView (`webview: { hosts: [] }`) and WebGL2. Native apps grant the map services under `network`; browser apps explicitly set `allowBrowserNetwork` and can constrain the page’s `connect-src`. The standard sources are `tiles.openfreemap.org` (vector tiles and fonts), `server.arcgisonline.com` (raster fallback) and `router.project-osrm.org` (driving routes). Custom HTTPS services need attribution; routing base URLs cannot contain a query or fragment. `offline` disables map network requests on both hosts. A dashed line is not road geometry. Without a graphical map, the places list remains selectable. |
| Photos | Supply an HTTP(S) URL, use the Wikimedia search resolver, or provide your own resolver. The host must permit the requested image and search domains. |
| Embeds and links | Enable inline WebViews for `HtmlView`. Its own content policy allows only the four CDNs named in `componentNotes.HtmlView`; a host grant does not allow arbitrary remote images or Google Fonts inside the frame. Permit `www.youtube-nocookie.com` for `YouTube` and grant the external URL schemes your links open. |
| Copy | Apps declaring capabilities need `clipboard` to copy code. |
| Math | Formula layout uses the host’s native TeX support; it does not bundle KaTeX. |

## Attribution

The upstream application and component library are MIT licensed; their notices are retained in [LICENSE](LICENSE). Keep the [Lucide and Feather](src/icons/LICENSE-Lucide.txt), [OpenUI icon resolver](src/icons/LICENSE-OpenUI.txt), [chess.js](src/chess/engine/LICENSE-chess.js.txt), and [MapLibre](tools/map/licenses/MAPLIBRE.txt) notices with distributions that use them. The bundled map viewer also includes the notices for its embedded dependencies.

The deck coach is a fan-made example, not affiliated with Supercell. Its approximate stats come from the [upstream arena](https://github.com/thesysdev/open-intelligent-ui/tree/main/public/arena), which attributes the underlying numbers to [RoyaleAPI](https://github.com/RoyaleAPI/cr-api-data). This module does not redistribute official card art. Photos, map tiles, and videos are subject to their providers’ terms and attribution requirements.
