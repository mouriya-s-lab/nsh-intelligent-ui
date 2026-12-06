import { mount, signal, Storage, Text } from "nsh";
import { Button, Form, IconButton, Input, Pressable } from "nsh-intelligent-ui";

function PracticeSetup() {
  const title = signal("");
  const timed = signal(false);
  let decks = 0;
  let sessions = 0;

  return (
    <Form onSubmit={(values) => Storage.setItem(`deck-${++decks}`, JSON.stringify(values))}>
      <Input label="Deck title" name="title" value={title()} onChange={title.set} rules={{ required: true }} />
      <IconButton label="Deck information" icon="info" />
      <Pressable label="Timed practice" selected={timed()} action={() => timed.set(!timed())}>
        <Text>Timed practice</Text>
      </Pressable>
      <Pressable
        label="Start practice"
        submit
        action={() => Storage.setItem(`session-${++sessions}`, JSON.stringify({ title: title(), timed: timed() }))}
      >
        <Text>Start practice</Text>
      </Pressable>
      <Button label="Save deck" />
    </Form>
  );
}

mount(PracticeSetup);
