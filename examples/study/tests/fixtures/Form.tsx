import { mount, signal, Storage } from "nsh";
import { Button, Checkbox, Form, Input, Text } from "nsh-intelligent-ui";

function Registration() {
  const email = signal("ada");
  const reminders = signal(false);
  const preview = signal("");
  let submissions = 0;

  return (
    <Form onSubmit={(values) => Storage.setItem(`registration-${++submissions}`, JSON.stringify(values))}>
      <Input label="Contact email" name="email" value={email()} onChange={email.set} rules={{ email: true }} />
      <Checkbox label="Send reminders" name="reminders" checked={reminders()} onChange={reminders.set} />
      <Button label="Preview" action={() => preview.set(`Draft for ${email()}`)} />
      <Text text={preview()} />
      <Button label="Register" />
    </Form>
  );
}

mount(Registration);
