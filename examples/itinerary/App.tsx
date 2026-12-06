import { mount, signal, View } from "nsh";
import { Caption, Checkbox, Col, Map, Text, Title, type MapMarkerData } from "nsh-intelligent-ui";

const places: MapMarkerData[] = [
  { label: "Ferry Building", lat: 37.7955, lng: -122.3937, category: "Waterfront" },
  { label: "Coit Tower", lat: 37.8024, lng: -122.4058, category: "Lookouts" },
  { label: "Pier 39", lat: 37.8087, lng: -122.4098, category: "Waterfront" },
];

function Itinerary() {
  const selected = signal("");
  const offline = signal(false);
  return <View class="flex-1 bg-background p-4">
    <Col gap={3} style={{ width: "100%", maxWidth: 840, alignSelf: "center" }}>
      <Title text="San Francisco waterfront" size="lg" />
      <Caption text="Select a map pin to choose the first stop. The line follows the driving route when it is available." />
      <Map markers={places} route allowBrowserNetwork selected={selected()} onSelectedChange={selected.set} height={400} offline={offline()} />
      <Text text={selected() ? `First stop: ${selected()}` : "No stop selected"} weight="semibold" />
      <Checkbox checked={offline()} label="Offline mode" onChange={offline.set} />
    </Col>
  </View>;
}

mount(Itinerary);
