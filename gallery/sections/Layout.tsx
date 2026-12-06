import { computed, signal, Text } from "nsh";
import { Box, Button, Card, Carousel, Col, Divider, Grid, Popover, Row, Spacer } from "nsh-intelligent-ui";

const kit = [
  { name: "Recorder", pocket: "Main compartment", detail: "Load fresh batteries and an empty memory card before the recorder goes in the bag." },
  { name: "Wind protection", pocket: "Lid pocket", detail: "Match the windshield to the recorder’s mic. Keep it dry and loose so the fur stays fluffy." },
  { name: "Headphones", pocket: "Front pocket", detail: "Coil the cable loosely and tuck the plug inside the ear cups so it won’t snag." },
];

export default function LayoutExample() {
  const items = kit.map(item => ({ ...item, packed: signal(false) }));
  const remaining = computed(() => items.filter(item => !item.packed()));

  return (
    <Col gap={4} class="min-w-0">
      <Col gap={1}>
        <Text role="header" accessibilityLevel={3} class="text-xl font-semibold text-foreground">Pack the recording kit</Text>
        <Text class="text-sm text-muted-foreground">Browse the kit cards. Mark each item packed as you put it in the bag.</Text>
      </Col>
      <Box padding={3} gap={1} class="rounded-lg bg-muted">
        <Row gap={2}>
          <Text class="text-sm font-semibold text-foreground">Packing sheet</Text>
          <Spacer />
          <Text accessibilityLiveRegion="polite" class="text-sm font-semibold text-foreground">{`${items.length - remaining().length} of ${items.length} packed`}</Text>
        </Row>
        <Text class="text-sm text-muted-foreground">
          {remaining().length === 0
            ? "Ready to leave. All three items are in the bag."
            : `Still to pack: ${remaining().map(item => item.name.toLowerCase()).join(", ")}.`}
        </Text>
      </Box>
      <Carousel accessibilityLabel="Recording kit items" itemWidth={292} gap={3}>
        {items.map(item => (
          <Card variant="outline" padding={4} gap={3}>
            <Col gap={1}>
              <Text class="text-xs text-muted-foreground">{item.pocket}</Text>
              <Text role="header" accessibilityLevel={4} class="text-lg font-semibold text-foreground">{item.name}</Text>
            </Col>
            <Text class="text-sm text-foreground">{item.detail}</Text>
            <Button
              label={`${item.packed() ? "Unpack" : "Pack"} ${item.name.toLowerCase()}`}
              variant="outline"
              action={() => item.packed.set(!item.packed())}
            />
          </Card>
        ))}
      </Carousel>
      <Divider />
      <Col gap={3}>
        <Row wrap justify="between" gap={2}>
          <Text role="header" accessibilityLevel={4} class="text-base font-semibold text-foreground">Field notes</Text>
          <Popover
            accessibilityLabel="Recording preflight check"
            trigger={<Text class="text-sm font-medium text-foreground underline">Recording preflight check</Text>}
            content={<Text class="text-sm text-popover-foreground">Record ten seconds of speech. Stop, then play the file through your headphones. Listen for a clear voice in both ears before you pack up.</Text>}
          />
        </Row>
        <Grid columns={2} minChildWidth={200} gap={4}>
          <Col gap={1}>
            <Text class="text-sm font-semibold text-foreground">At the door</Text>
            <Text class="text-sm text-muted-foreground">Check the recorder’s clock so the file times match your field notebook.</Text>
          </Col>
          <Col gap={1}>
            <Text class="text-sm font-semibold text-foreground">At the site</Text>
            <Text class="text-sm text-muted-foreground">Before the first take, say the location and date into the mic so you can identify the recording later.</Text>
          </Col>
        </Grid>
      </Col>
    </Col>
  );
}
