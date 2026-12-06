import { mount, signal, View } from "nsh";
import { Card, Checkbox, Flashcard, Text, Timer, Title } from "nsh-intelligent-ui";

function Study() {
  const remembered = signal(false);
  const seconds = signal(30);
  return (
    <View class="flex-1 justify-center bg-background p-6">
      <Card padding={5} gap={4} style={{ width: "100%", maxWidth: 540, alignSelf: "center" }}>
        <Title text="Japanese vocabulary" size="lg" />
        <Flashcard front="木漏れ日" back="Sunlight filtering through leaves" hint="Tap to reveal the meaning" />
        <Checkbox checked={remembered()} onChange={remembered.set} label="I remembered this word" />
        <Text text={remembered() ? "Ready for the next word" : "Keep this word in the review pile"} />
        <Timer seconds={seconds()} onChange={seconds.set} label="Study interval" />
      </Card>
    </View>
  );
}

mount(Study);
