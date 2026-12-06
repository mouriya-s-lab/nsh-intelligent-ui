import { host, mount, setTheme, signal, View } from "nsh";
import { Box, Caption, Card, Checkbox, Col, List, RadioGroup, Text, Title } from "nsh-intelligent-ui";

function ReadableSurface() {
  const highlight = signal(false);
  const night = signal(false);
  return (
    <View class="flex-1 gap-2 bg-background p-4">
      <Box background="#111111" padding={3} gap={2}>
        <Col gap={1}>
          <Title text="Japanese vocabulary" />
          <Caption text="Today's practice deck" />
        </Col>
        <List
          accessibilityLabel="Pronunciations"
          marker="none"
          style={[{ backgroundColor: "#182a35" }, highlight() && { backgroundColor: "#493919" }]}
          items={[
            <Text
              text="benkyō"
              color="#bde5ff"
              style={[{ fontSize: 16 }, highlight() && { color: "#ffe89b", fontSize: 22 }]}
            />,
          ]}
        />
        <Box background="canvas" gap={0}>
          <Title text="Answer card" />
          <Caption text="Read the translation" />
        </Box>
        <Box background="canvas" style={{ backgroundColor: "rgba(255, 255, 255, 0)" }} gap={0}>
          <Title text="Deck footer" />
          <Caption text="Shared with your class" />
        </Box>
      </Box>
      <Title text="Study settings" />
      <Caption text="Options for this deck" />
      <Checkbox label="Highlight pronunciations" checked={highlight()} onChange={highlight.set} />
      <Checkbox label="Use night reading colors" checked={night()} onChange={night.set} />
      <Box
        background="#192733"
        gap={0}
        style={[
          { backgroundColor: "#fff8ed" },
          [null, night() && [false, { backgroundColor: "#25384a" }]],
          [{ backgroundColor: "" }, { backgroundColor: undefined }],
        ]}
      >
        <Title text="Reading passage" />
        <Caption text="Listen before repeating" />
        <Title class="text-[#a86330]" text="Teacher’s note" />
        <Text
          text="Pitch accent"
          color="#8b435c"
          style={[{ fontSize: 15 }, night() && { color: "#fee0a1", fontSize: 20 }]}
        />
      </Box>
    </View>
  );
}

const finishes = [
  { label: "Light mist", value: "rgba(255, 255, 255, 1%)" },
  { label: "Frosted", value: "rgb(255 255 255 / 80%)" },
  { label: "Solid white", value: "rgba(255, 255, 255, 1.0)" },
  { label: "Clear", value: "transparent" },
];

function ListeningDesk() {
  const finish = signal(finishes[0].value);
  const tracing = signal(false);
  return (
    <View class="flex-1 gap-2 bg-background p-4">
      <Box background="#111">
        <Box background="canvas" style={{ backgroundColor: finish() }}>
          <Title text="Listen" />
          <Box background="#0005"><Caption text="Replay the phrase" /></Box>
          <Text text="Pitch mark" color="#be652b" />
        </Box>
      </Box>
      <RadioGroup label="Player finish" options={finishes} value={finish()} onChange={finish.set} />
      <Checkbox label="Use tracing paper" checked={tracing()} onChange={tracing.set} />
      <Box background={tracing() ? "#fff6" : "#fff1"}><Title text="Practice notebook" /></Box>
      <Box background="#111">
        <Card variant="soft">
          <Box background="#ffffff66">
            <Title text="Transcript" />
            <Box background="#fff6"><Caption text="Selected phrase" /></Box>
          </Box>
        </Card>
        <Card variant="outline" style={tracing() ? { backgroundColor: "#fff2" } : undefined}>
          <Box background="#ffffff66"><Title text="Translation" /></Box>
        </Card>
      </Box>
      <Box background="#777">
        <Box style={{ backgroundColor: "midnightblue" }}>
          <Box background="#fff6"><Title text="Audio introduction" /></Box>
        </Box>
        <Box style={{ backgroundImage: "radial-gradient(#233443, #101820)" }}>
          <Box background="#fff6">
            <Title text="Cover notes" />
            <Box background="#777">
              <Box background="#fff6"><Title text="Printed liner notes" /></Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </View>
  );
}

if (host.params.page === "listening") {
  setTheme({ cssVars: { light: { background: "#888888", card: "#111111" } } });
  mount(ListeningDesk);
} else {
  setTheme({ cssVars: { light: { background: "#fff8ed", foreground: "#111111", "muted-foreground": "#595959" } } });
  mount(ReadableSurface);
}
