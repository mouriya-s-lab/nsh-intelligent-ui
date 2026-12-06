import { mount, signal, Storage, Text, View } from "nsh";
import { Button, Checkbox, DatePicker, Form } from "nsh-intelligent-ui";

function Accession() {
  const date = signal("2025-02-29");
  let edits = 0;
  let accessions = 0;

  return (
    <Form onSubmit={values => Storage.setItem(`accession-${++accessions}`, JSON.stringify(values))}>
      <DatePicker
        label="Accession date"
        name="date"
        min="1880-03-14"
        value={date()}
        rules={{ required: true }}
        onChange={next => {
          date.set(next);
          Storage.setItem(`date-edit-${++edits}`, next);
        }}
      />
      <Text>{`Draft date: ${date()}`}</Text>
      <Button label="Restore archive date" action={() => date.set("1880-03-15")} />
      <Button label="File accession" />
    </Form>
  );
}

function Release() {
  const approved = signal(false);
  const confirmed = signal(false);
  const notice = signal("");
  let releases = 0;

  return (
    <Form onSubmit={values => Storage.setItem(`release-${++releases}`, JSON.stringify(values))}>
      <Checkbox label="Archivist approval" name="approved" checked={approved()} rules={{ required: true }} />
      <Checkbox
        label="Confirm publication"
        name="confirmed"
        checked={confirmed()}
        rules={{ required: true }}
        onChange={next => {
          if (approved()) confirmed.set(next);
          else notice.set("Publication needs the archivist’s approval");
        }}
      />
      <Text>{notice()}</Text>
      <Button label="Import signed approval" action={() => {
        approved.set(true);
        notice.set("");
      }} />
      <Button label="Publish" />
    </Form>
  );
}

mount(() => (
  <View class="flex-1 gap-4 p-4">
    <Accession />
    <Release />
  </View>
));
