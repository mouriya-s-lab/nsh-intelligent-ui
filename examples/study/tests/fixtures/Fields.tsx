import { batch, mount, signal, Text, View } from "nsh";
import { Button, Input, RadioGroup } from "nsh-intelligent-ui";

const audiences = [
  { value: "private", label: "Only me" },
  { value: "group", label: "Study group" },
];

function Fields() {
  const title = signal("");
  const audience = signal("private");
  const shares = signal(0);

  function loadSample() {
    batch(() => {
      title.set("Kanji");
      audience.set("private");
    });
  }

  return (
    <View class="flex-1 gap-2 p-4">
      <Input label="Deck title" value={title()} onChange={title.set} />
      <RadioGroup label="Audience" options={audiences} value={audience()} onChange={audience.set} />
      <Text>{`Preview: ${title()} (${audience()})`}</Text>
      <Button label="Load sample" action={loadSample} />
      <Button label="Share deck" disabled={audience() === "private"} action={() => shares.set(shares() + 1)} />
      <Text>{`Shares: ${shares()}`}</Text>
    </View>
  );
}

mount(Fields);
