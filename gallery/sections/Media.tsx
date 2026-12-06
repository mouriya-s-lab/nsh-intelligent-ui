import { signal, View } from "nsh";
import {
  Button, Caption, Checkbox, Col, Grid, Icon, Image, Link, Map, MapMarker, Row,
  SearchImage, Text, Title, YouTube, type ImageSearchResolver, type MapMarkerData,
} from "nsh-intelligent-ui";

type Stop = MapMarkerData & { medium: "photograph" | "film" | "archive"; brief: string };

const stops = [
  {
    label: "Battery East", lat: 37.808838, lng: -122.475250, medium: "photograph",
    brief: "Frame the two bridge towers from the bluff. Use the sweep of the suspension cable to lead the eye across the strait.",
  },
  {
    label: "Fort Point", lat: 37.810556, lng: -122.477222, medium: "film",
    brief: "Look up from the brick fort beneath the bridge’s south approach. Compare the curves of the masonry with the steel arch overhead.",
  },
  {
    label: "Palace of Fine Arts", lat: 37.802778, lng: -122.448333, medium: "archive",
    brief: "Work from the edge of the lagoon. Find a reference view, then decide whether to include the rotunda’s reflection in your frame.",
  },
] as const satisfies readonly Stop[];

const bridgeFile = "Golden_Gate_Bridge_as_seen_from_Battery_East.jpg";
const bridgeSource = `https://commons.wikimedia.org/wiki/File:${bridgeFile}`;
const bridgePhoto = `https://upload.wikimedia.org/wikipedia/commons/thumb/b/bf/${bridgeFile}/960px-${bridgeFile}`;

function BridgePhotograph() {
  return <Col gap={1}>
    <Image src={bridgePhoto} fit="contain" aspectRatio={960 / 600}
      alt="The Golden Gate Bridge extends from the Battery East bluff toward the Marin Headlands."
      caption="Golden Gate Bridge as seen from Battery East · 2017" />
    <Caption text={`© Frank Schulenburg. [Wikimedia Commons source](${bridgeSource}) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Unchanged thumbnail from upload.wikimedia.org.`} />
  </Col>;
}

function FortFilm() {
  const open = signal(false);
  return <Col gap={2}>
    <Text size="sm" weight="semibold" text="Under the Arches of Fort Point" />
    <Caption text="Golden Gate National Recreation Area. Loading opens www.youtube-nocookie.com; the player may contact other YouTube services. YouTube decides whether playback is available here." />
    <Button label={open() ? "Close player" : "Load ranger film"} variant="outline" action={() => open.update(value => !value)} />
    <If when={open()}><YouTube video="HLkGfxYnSNM" title="Under the Arches of Fort Point" /></If>
  </Col>;
}

function field(value: unknown, key: string | number): unknown {
  return value !== null && typeof value === "object" && Object.hasOwn(value, key) ? Reflect.get(value, key) : undefined;
}

function CommonsResult() {
  const source = signal<string>();
  const resolve: ImageSearchResolver = async (query, abort) => {
    const params = new URLSearchParams({
      action: "query", format: "json", formatversion: "2", origin: "*",
      generator: "search", gsrnamespace: "6", gsrlimit: "1",
      gsrsearch: `intitle:"${query}" "San Francisco" filetype:bitmap filesize:<2048 haswbstatement:P275=Q6938433`,
      prop: "imageinfo", iiprop: "size|mime|url|extmetadata", iiextmetadatafilter: "LicenseShortName",
    });
    const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      credentials: "omit", signal: AbortSignal.any([abort, AbortSignal.timeout(8000)]),
      headers: { "Api-User-Agent": "nsh-intelligent-ui gallery (https://github.com/mouriya-s-lab/nsh-intelligent-ui)" },
    });
    if (!response.ok) throw new Error(`Commons search returned ${response.status}`);
    const body: unknown = await response.json();
    abort.throwIfAborted();
    if (field(body, "error")) throw new Error("Commons search unavailable");
    const page = field(field(field(body, "query"), "pages"), 0);
    const image = field(field(page, "imageinfo"), 0);
    const license = field(field(field(image, "extmetadata"), "LicenseShortName"), "value");
    const src = field(image, "url"), record = field(image, "descriptionurl"), size = field(image, "size");
    if (license !== "CC0" || field(image, "mime") !== "image/jpeg" || typeof size !== "number" || size > 2 * 1024 * 1024 ||
        typeof src !== "string" || !src.startsWith("https://upload.wikimedia.org/wikipedia/commons/") ||
        typeof record !== "string" || !record.startsWith("https://commons.wikimedia.org/wiki/File:")) return [];
    source.set(record);
    return [src];
  };
  return <Col gap={1}>
    <SearchImage query="Palace of Fine Arts" resolve={resolve} fit="contain" aspectRatio={1.5} />
    <If when={source()}>{href => <Link url={href()} text="Photo and CC0 dedication on Commons" />}</If>
  </Col>;
}

function PalaceArchive() {
  const open = signal(false);
  return <Col gap={2}>
    <Caption text="Search commons.wikimedia.org for “Palace of Fine Arts” in San Francisco. Only a CC0 JPEG up to 2 MiB from upload.wikimedia.org is shown. The top result can change or may not qualify." />
    <Button label={open() ? "Close photo search" : "Search Commons photos"} variant="outline" action={() => open.update(value => !value)} />
    <If when={open()}><CommonsResult /></If>
  </Col>;
}

export default function MediaExample() {
  const selected = signal<Stop>(stops[0]);
  const offline = signal(false);
  function select(label: string) {
    const next = stops.find(stop => stop.label === label);
    if (next) selected.set(next);
  }
  return <Col gap={4} class="min-w-0">
    <Col gap={1}>
      <Title size="lg" text="A San Francisco photo itinerary" />
      <Text size="sm" text="Choose a stop for its shot notes. Start with the bridge photograph, look under the arches in a ranger film, then search for a view of the lagoon." />
    </Col>
    <View role="group" accessibilityLabel="Photo itinerary stops" class="flex-row flex-wrap items-start gap-3">
      <Each of={stops} key={stop => stop.label}>{(stop, index) => (
        <MapMarker label={stop().label} lat={stop().lat} lng={stop().lng} ordinal={index() + 1}
          selected={selected().label === stop().label} onSelectedChange={select} />
      )}</Each>
    </View>
    <Grid columns={2} minChildWidth={320} gap={5}>
      <Col gap={3} class="min-w-0">
        <Row gap={2}>
          <Icon name="camera" color="muted" />
          <Title size="md" text={selected().label} />
        </Row>
        <Text size="sm" text={selected().brief} />
        <If when={selected().medium === "photograph"}><BridgePhotograph /></If>
        <If when={selected().medium === "film"}><FortFilm /></If>
        <If when={selected().medium === "archive"}><PalaceArchive /></If>
      </Col>
      <Col gap={2} class="min-w-0">
        <Title size="md" text="Route between stops" />
        <Map markers={stops} route allowBrowserNetwork offline={offline()} height={340}
          selected={selected().label} onSelectedChange={select} />
        <Checkbox label="Offline map" checked={offline()} onChange={offline.set} />
        <Caption text="Online, tiles come from tiles.openfreemap.org or server.arcgisonline.com; router.project-osrm.org receives the three stop coordinates. The map reports whether roads are available. A dashed line connects places, not roads." />
      </Col>
    </Grid>
  </Col>;
}
