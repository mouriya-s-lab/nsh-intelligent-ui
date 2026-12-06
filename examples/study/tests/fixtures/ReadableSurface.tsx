import { mount, setTheme, signal, View } from "nsh";
import { Box, Caption, Checkbox, Col, List, Text, Title } from "nsh-intelligent-ui";

setTheme({ cssVars: { light: { background: "#fff8ed", foreground: "#111111", "muted-foreground": "#595959" } } });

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

mount(ReadableSurface);
