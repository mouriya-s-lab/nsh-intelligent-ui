import { mount, signal, Storage, Text } from "nsh";
import { Button, Form, Input } from "nsh-intelligent-ui";

function StudyPlan() {
  const goal = signal("");
  const batchSize = signal<number | null>(null);
  const goalEdits = signal(0);
  const batchEdits = signal(0);
  const locked = signal(false);
  let saves = 0;

  return (
    <Form onSubmit={(values) => Storage.setItem(`plan-${++saves}`, JSON.stringify(values))}>
      <Input
        label="Review goal" name="goal" value={goal()} rules={{ numeric: true }}
        onChange={(value) => {
          goalEdits.set(goalEdits() + 1);
          if (!locked()) goal.set(value);
        }}
      />
      <Input
        label="Batch size" name="batchSize" type="number" value={batchSize()} rules={{ min: 1 }}
        onChange={(value) => {
          batchEdits.set(batchEdits() + 1);
          if (!locked()) batchSize.set(value);
        }}
      />
      <Text>{`Goal: ${goal() || "unset"}; edits: ${goalEdits()}`}</Text>
      <Text>{`Batch: ${batchSize() ?? "unset"}; edits: ${batchEdits()}`}</Text>
      <Button label="Lock plan" action={() => locked.set(true)} disabled={locked()} />
      <Button label="Save plan" />
    </Form>
  );
}

mount(StudyPlan);
