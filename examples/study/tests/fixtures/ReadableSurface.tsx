import { mount, setTheme, signal, View } from "nsh";
import { Box, Caption, Checkbox, Col, List, Text, Title } from "nsh-intelligent-ui";

setTheme({ cssVars: { light: { foreground: "#111111", "muted-foreground": "#595959" } } });

function ReadableSurface() {
  const highlight = signal(false);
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
      </Box>
      <Title text="Study settings" />
      <Caption text="Options for this deck" />
      <Checkbox label="Highlight pronunciations" checked={highlight()} onChange={highlight.set} />
    </View>
  );
}

mount(ReadableSurface);
