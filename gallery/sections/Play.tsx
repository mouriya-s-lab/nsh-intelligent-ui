import { computed, signal, Text as NativeText } from "nsh";
import { Button, Caption, Celebration, Col, Flashcard, HtmlView, Row, Text, Title } from "nsh-intelligent-ui";

const deck = [
  { bits: "1010", answer: "8 + 2 = 10" },
  { bits: "0111", answer: "4 + 2 + 1 = 7" },
  { bits: "1100", answer: "8 + 4 = 12" },
] as const;

type Review = { queue: readonly (typeof deck)[number][]; turns: number };

const bitExerciseHtml = `
<style>
  body { background: Canvas; color: CanvasText; }
  main { padding: 16px; }
  fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
  legend { padding: 0; font-size: 1rem; font-weight: 600; }
  p { margin: 4px 0 12px; }
  .places { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; max-width: 22rem; }
  label { min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 6px; border: 1px solid ButtonBorder; border-radius: 8px; cursor: pointer; }
  input { margin: 0; }
  output { display: block; margin-top: 12px; font: 600 1rem/1.5 ui-monospace, monospace; }
</style>
<main>
  <fieldset>
    <legend>Build the number 13</legend>
    <p>Switch on the binary places that add up to 13.</p>
    <div class="places">
      <label><input type="checkbox" value="8">8</label>
      <label><input type="checkbox" value="4">4</label>
      <label><input type="checkbox" value="2">2</label>
      <label><input type="checkbox" value="1">1</label>
    </div>
  </fieldset>
  <output aria-live="polite">0000₂ = 0</output>
</main>
<script>
  const places = Array.from(document.querySelectorAll('input'));
  const result = document.querySelector('output');
  document.querySelector('fieldset').addEventListener('change', () => {
    const value = places.reduce((sum, place) => sum + (place.checked ? Number(place.value) : 0), 0);
    const bits = value.toString(2).padStart(4, '0');
    result.textContent = bits + '₂ = ' + value + (value === 13 ? ' · Target reached' : '');
  });
</script>`;

function PracticeSession() {
  const review = signal<Review>({ queue: deck, turns: 0 });
  const complete = () => review().queue.length === 0;
  const current = computed(() => {
    const { queue, turns } = review();
    const card = queue[0];
    return card ? [{ card, turn: turns + 1 }] : [];
  });

  function mark(result: "learned" | "again") {
    const { queue, turns } = review();
    const card = queue[0];
    if (!card) return;
    const next = queue.slice(1);
    if (result === "again") next.push(card);
    review.set({ queue: next, turns: turns + 1 });
  }

  return (
    <Col gap={6}>
      <Col gap={3}>
        <Title size="lg" text="Read four-bit numbers" />
        <Text size="sm" text="The places are worth 8, 4, 2 and 1 from left to right. Add the places showing 1, then flip the card to check your answer." />
        <NativeText class="text-sm font-medium text-foreground" accessibilityLiveRegion="polite">
          {complete()
            ? `Review complete: all ${deck.length} cards marked learned in ${review().turns} turns.`
            : `Turn ${review().turns + 1} · ${deck.length - review().queue.length} of ${deck.length} marked learned`}
        </NativeText>
        <Each of={current()} key={entry => entry.turn}>
          {entry => <Flashcard front={entry().card.bits} back={entry().card.answer} hint="Flip to check the decimal value" />}
        </Each>
        <If when={!complete()}>
          <Row wrap gap={2}>
            <Button label="Mark learned" action={() => mark("learned")} />
            <Button variant="outline" label="Review again" action={() => mark("again")} />
          </Row>
          <Caption text="Review again puts this card at the back of the deck." />
        </If>
      </Col>
      <Col gap={2}>
        <Title size="md" text="Try the bit switches" />
        <HtmlView title="Build 13 with four bit switches" html={bitExerciseHtml} />
        <Caption text="The switches run in an isolated guest. They don't change your card progress." />
      </Col>
      <Celebration when={complete()} interacted={review().turns > 0} paused={false} />
    </Col>
  );
}

export default function PlayExample() {
  const session = signal(1);
  return (
    <Col gap={4}>
      <Each of={[session()]}>{() => <PracticeSession />}</Each>
      <Button variant="ghost" label="Reset session" action={() => session.set(session() + 1)} />
    </Col>
  );
}
