import { mount, signal, Storage } from "nsh";
import { Button, DatePicker, Form, Input } from "nsh-intelligent-ui";

function ArchiveRecord() {
  const age = signal("");
  let saved = 0;
  return <Form onSubmit={record => Storage.setItem(`record-${++saved}`, JSON.stringify(record))}>
    <DatePicker label="Acquired" name="acquired" value="1880-03-15" />
    <DatePicker label="Conservation review" name="review" min="2150-01-01" value="2151-04-10" />
    <DatePicker label="Printed" name="printed" max="1820-01-01" value="1790-06-01" />
    <Input label="Reader age" name="age" value={age()} onChange={age.set} rules={{ min:18, max:120 }} />
    <Button label="File record" />
  </Form>;
}

mount(ArchiveRecord);
