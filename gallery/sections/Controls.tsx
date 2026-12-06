import { batch, signal, Text, View } from "nsh";
import {
  Button, Checkbox, DatePicker, Form, IconButton, Input, Pressable, RadioGroup,
  SegmentedControl, Select, Slider, TextArea, Timer, type FieldValue,
} from "nsh-intelligent-ui";

const audiences = ["Project team", "New colleagues", "Conference audience"];
const formats = ["Solo", "With a listener"];
const listeningGoals = ["Pacing", "Clarity", "Transitions"];
const openingCue = "What problem are we solving?";
const column = "min-w-0 grow shrink basis-[240px] gap-4";
const caption = "text-sm text-muted-foreground";

type SubmittedFields = Readonly<Record<string, FieldValue>>;

function localDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function timingLine(minutes: number, reserveClose: boolean) {
  return reserveClose ? `${minutes - 1} min for the talk · 1 min to close` : `${minutes} min for the talk · no separate close`;
}

function RunSheet(props: { fields: SubmittedFields; edit: () => void }) {
  const sheet = props.fields;
  const minutes = Number(sheet.minutes);
  const reserveClose = sheet.reserveClose === true;
  const seconds = signal(minutes * 60);
  const cue = () => seconds() === 0 ? "Time. Take a moment to note what you would change."
    : reserveClose && seconds() <= 60 ? "Closing minute: land your final point."
    : `Listen for ${String(sheet.focus).toLowerCase()} as you rehearse.`;

  return (
    <View class="min-w-0 gap-5">
      <View class="min-w-0 gap-1">
        <Text class="text-xs font-semibold text-muted-foreground" accessibilityLiveRegion="polite">Run sheet ready</Text>
        <Text role="header" accessibilityLevel={3} class="text-xl font-semibold text-foreground">{String(sheet.title)}</Text>
        <Text class={caption}>{`${sheet.date} · ${sheet.format} · ${minutes} min`}</Text>
      </View>
      <View class="min-w-0 gap-2 border-l-2 border-border pl-4">
        <Text class="text-sm font-semibold text-foreground">Speaker cues</Text>
        <Text class="text-sm text-foreground">{`Audience: ${sheet.audience}`}</Text>
        <Text class="text-sm text-foreground">{`Listen for: ${sheet.focus}`}</Text>
        <Text class={caption}>{timingLine(minutes, reserveClose)}</Text>
        <Text class={caption}>{sheet.notes === "" ? "No speaker notes." : String(sheet.notes)}</Text>
      </View>
      <View class="min-w-0 gap-2">
        <Timer label="Rehearsal clock" seconds={seconds()} onChange={seconds.set} />
        <Text class={caption} accessibilityLiveRegion="polite">{cue()}</Text>
      </View>
      <View class="min-w-0 gap-2">
        <Button label="Edit run sheet" variant="outline" action={props.edit} />
        <Text class={caption}>Editing stops the clock and keeps your settings.</Text>
      </View>
    </View>
  );
}

export default function ControlsExample() {
  const today = localDay(new Date());
  const title = signal("");
  const date = signal(today);
  const audience = signal(audiences[0]);
  const format = signal(formats[0]);
  const focus = signal(listeningGoals[0]);
  const minutes = signal(10);
  const reserveClose = signal(false);
  const notes = signal("");
  const submitted = signal<SubmittedFields>();
  const lightning = () => minutes() === 5 && reserveClose();
  const hasOpeningCue = () => notes().split("\n").includes(openingCue);

  function applyLightningTiming() {
    batch(() => {
      minutes.set(5);
      reserveClose.set(true);
    });
  }

  function insertOpeningCue() {
    notes.set(notes() ? `${openingCue}\n${notes()}` : openingCue);
  }

  return (
    <View class="min-w-0">
      <If when={!submitted()}>
        <Form onSubmit={(fields) => submitted.set(fields)}>
          <View class="min-w-0 gap-1">
            <Text role="header" accessibilityLevel={3} class="text-xl font-semibold text-foreground">Rehearse a talk</Text>
            <Text class={caption}>Set a time limit and jot down your cues. Build the run sheet to open its countdown.</Text>
          </View>
          <View class="min-w-0 flex-row flex-wrap gap-5">
            <View class={column}>
              <Text role="header" accessibilityLevel={4} class="text-base font-semibold text-foreground">Timing</Text>
              <Pressable label="Use lightning-talk timing" submit={false} action={applyLightningTiming} selected={lightning()} disabled={lightning()} padding={3} background="surface-strong">
                <View class="min-w-0 gap-1 pr-6">
                  <Text class="text-sm font-semibold text-foreground">Use lightning-talk timing</Text>
                  <Text class={caption}>5 minutes total, including a 1-minute close.</Text>
                </View>
              </Pressable>
              <Slider label="Time limit" name="minutes" min={2} max={20} step={1} unit=" min" value={minutes()} onChange={minutes.set} />
              <Checkbox label="Reserve the final minute for the close" name="reserveClose" checked={reserveClose()} onChange={reserveClose.set} />
              <Text class={caption}>{timingLine(minutes(), reserveClose())}</Text>
            </View>
            <View class={column}>
              <Text role="header" accessibilityLevel={4} class="text-base font-semibold text-foreground">Listening brief</Text>
              <Select name="audience" label="Who is the talk for?" options={audiences} value={audience()} onChange={audience.set} />
              <View class="min-w-0 gap-2">
                <Text class="text-sm font-medium text-foreground">Rehearsal format</Text>
                <SegmentedControl name="format" accessibilityLabel="Rehearsal format" options={formats} value={format()} onChange={format.set} block />
              </View>
              <RadioGroup label="Listen for" name="focus" options={listeningGoals} variant="pills" value={focus()} onChange={focus.set} />
            </View>
          </View>
          <View class="min-w-0 gap-3 border-t border-border pt-5">
            <TextArea label="Speaker notes" name="notes" placeholder="A story, a transition, a closing line…" rows={3} value={notes()} onChange={notes.set} />
            <View class="min-w-0 flex-row items-center gap-2">
              <IconButton label="Insert opening question" icon="plus" submit={false} disabled={hasOpeningCue()} action={insertOpeningCue} style={{ width: 40, height: 40 }} />
              <Text class="min-w-0 shrink text-sm text-muted-foreground">{hasOpeningCue() ? "Opening question added." : `Insert an opening cue: “${openingCue}”`}</Text>
            </View>
          </View>
          <View class="min-w-0 gap-4">
            <View class="min-w-0 flex-row flex-wrap gap-4">
              <Input class={column} name="title" label="Talk title" placeholder="What is your talk called?" value={title()} onChange={title.set} rules={{ required: true, pattern: "\\S" }} />
              <DatePicker class={column} name="date" label="Rehearsal date" min={today} value={date()} onChange={date.set} rules={{ required: true }} />
            </View>
            <Button label="Build run sheet" size="lg" submit />
          </View>
        </Form>
      </If>
      <If when={submitted()}>
        {(fields) => <RunSheet fields={fields()} edit={() => submitted.set(undefined)} />}
      </If>
    </View>
  );
}
