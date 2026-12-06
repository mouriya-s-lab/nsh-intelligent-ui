import type * as Library from "./index";

export const componentGroups = {
  Layout: ["Col", "Row", "Box", "Grid", "Card", "Carousel", "Popover", "Divider", "Spacer"],
  Typography: ["Title", "Text", "Caption", "Label", "Badge", "Link", "List", "ListItem", "Markdown", "Quote", "Code", "Math"],
  Controls: ["Button", "IconButton", "Pressable", "Input", "TextArea", "Select", "SegmentedControl", "Slider", "Checkbox", "RadioGroup", "DatePicker", "Timer", "Form"],
  Media: ["Image", "SearchImage", "Icon", "YouTube", "Map", "MapMarker"],
  Data: ["Table", "Chart"],
  Play: ["Flashcard", "Celebration", "HtmlView"],
  Drawing: ["Svg", "G", "Circle", "Ellipse", "Rect", "Line", "Path", "Polyline", "Polygon", "SvgText"],
  Chess: ["ChessBoard", "MoveList", "PositionSummary", "EvalBar", "ChessPiece"],
  Decks: ["GameCard", "ElixirMeter", "DeckSummary", "DeckSim", "Arena"],
} as const satisfies Record<string, readonly (keyof typeof Library)[]>;

export type ComponentGroup = keyof typeof componentGroups;
export type ComponentName = (typeof componentGroups)[ComponentGroup][number];

export const componentNotes: Partial<Record<ComponentName, string>> = {
  Box: "View dimensions use points, %, px, rem, vw, vh or auto. Browser em and fr box dimensions are not supported.",
  Grid: "The grid fits columns to the available native width. Use the gap prop when sizing adaptive tracks.",
  Popover: "Use accessibilityLabel to name an icon-only trigger. A text trigger uses its visible text by default. The native popover follows its anchor while scrolling. On touch hosts an outside tap dismisses it without activating content underneath.",
  Carousel: "Swipe, scroll or use the native navigation controls. The browser-only edge fade is omitted.",
  Link: "Only absolute HTTP(S) destinations are actionable; the host chooses where they open.",
  Markdown: "Uses NSH’s native Markdown grammar. Raw HTML is literal, images show alt text, and links require HTTP(S).",
  Math: "The host typesets supported TeX. Unsupported formulas can appear as monospace source rather than KaTeX output.",
  Code: "Copy uses the system clipboard. A host that cannot confirm the write reports ‘Copy requested’.",
  Form: "Provide onSubmit for application delivery. Local actions do not validate the form unless the button requests submit.",
  Button: "An action is an application callback. Outside a form, an actionless button does not send a chat message.",
  DatePicker: "Dates are YYYY-MM-DD. The native calendar disables out-of-range dates instead of accepting the click and showing a rejection.",
  Chart: "Repeated categorical labels occupy separate positions. Wide charts scroll natively.",
  Svg: "Native canvas clips shapes at the drawing bounds. Font metrics use the host system font.",
  Image: "Supply an absolute HTTP(S) image URL. The host’s network grants apply.",
  SearchImage: "The default resolver sends the query to Wikipedia and Wikimedia Commons. Grant those hosts and the returned image host, or provide your own resolve callback.",
  Map: "MapLibre needs an inline WebView and WebGL2. Grant the data hosts on native; set allowBrowserNetwork on web for OpenFreeMap, Esri raster fallback and OSRM driving routes. Offline mode disables network on either host. If the map is unavailable, use the places list. A dashed line is not road geometry.",
  MapMarker: "Pass marker records to Map.markers. MapMarker is also a selectable standalone native pin.",
  HtmlView: "Guest scripts run in an isolated frame. Inline WebView capability is required. Remote resources are limited to cdn.jsdelivr.net, unpkg.com, cdnjs.cloudflare.com and esm.sh. Ordinary remote images and Google Fonts are blocked; use embedded data images/fonts or use the native Image component outside the frame.",
  YouTube: "Playback needs a WebView grant for www.youtube-nocookie.com, an embeddable video and network access. Playback availability is decided by YouTube.",
  Celebration: "Pass interacted and paused to connect the burst to your app’s user-interaction and streaming state. Reduced-motion hosts suppress it.",
  GameCard: "Official art is not distributed. Supply authorized art or use the built-in monogram.",
  DeckSim: "Results are simulations against an approximate card catalog, not observed match statistics.",
  Arena: "The arena uses native drawing and approximate sample stats; no official Supercell artwork is included.",
  ChessBoard: "Moves are SAN strings. Promotion chooses a queen, as upstream; computer suggestions use a shallow local engine.",
};
