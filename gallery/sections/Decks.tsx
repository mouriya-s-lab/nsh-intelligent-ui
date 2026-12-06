import { computed, signal } from "nsh";
import {
  Arena, Button, Caption, Card, Col, DeckSim, DeckSummary, ElixirMeter,
  GameCard, Grid, Row, Select, Title,
} from "nsh-intelligent-ui";

const buildings = [
  { name: "Cannon", cost: 3, note: "Cannon draws Balloon toward it but can only shoot ground troops." },
  { name: "Tesla", cost: 4, note: "Tesla can shoot both Balloon and ground troops." },
  { name: "Inferno Tower", cost: 5, note: "Inferno Tower can target Lava Hound. Its damage builds while it stays on one target." },
] as const;

type Building = (typeof buildings)[number];
type PracticeView = "lineup" | "matchups" | "arena";

const buildingOptions = buildings.map(({ name, cost }) => ({ value: name, label: `${name} · ${cost} elixir` }));
const opponent = "Lava Loon";

export default function DecksExample() {
  const decks = [
    {
      name: "Hog Cycle", winCondition: "Hog Rider", cost: 4,
      support: ["Musketeer", "Ice Golem", "Ice Spirit", "Skeletons", "Fireball", "The Log"],
      building: signal<Building>(buildings[0]),
    },
    {
      name: "Log Bait", winCondition: "Goblin Barrel", cost: 3,
      support: ["Princess", "Goblin Gang", "Knight", "Ice Spirit", "Rocket", "The Log"],
      building: signal<Building>(buildings[2]),
    },
  ] as const;
  const deckOptions = decks.map(deck => deck.name);
  const deck = signal<(typeof decks)[number]>(decks[0]);
  const view = signal<PracticeView>("lineup");
  const building = () => deck().building();
  const cards = computed(() => [deck().winCondition, ...deck().support, building().name]);
  const reserve = () => 10 - deck().cost - building().cost;

  function chooseDeck(name: string) {
    const next = decks.find(option => option.name === name);
    if (next) deck.set(next);
  }

  function chooseBuilding(name: string) {
    const next = buildings.find(option => option.name === name);
    if (next) deck().building.set(next);
  }

  return (
    <Col gap={4} class="min-w-0">
      <If when={view() !== "arena"}>
        <Col gap={3}>
          <Col gap={1}>
            <Title size="lg" text="Prepare for Lava Loon" />
            <Caption text="Choose a tournament lineup and tune its defensive building for Lava Hound and Balloon." />
          </Col>
          <Grid columns={2} minChildWidth={170} gap={3}>
            <Select label="Tournament lineup" options={deckOptions} value={deck().name} onChange={chooseDeck} />
            <Select label="Defensive building" options={buildingOptions} value={building().name} onChange={chooseBuilding} />
          </Grid>
          <Row wrap gap={2}>
            <Button label={view() === "lineup" ? "Simulate matchups" : "Review lineup"}
              action={() => view.set(view() === "lineup" ? "matchups" : "lineup")} />
            <Button label="Enter practice arena" variant="outline" action={() => view.set("arena")} />
          </Row>
        </Col>
      </If>

      <If when={view() === "lineup"}>
        <Col gap={4}>
          <Col gap={2}>
            <Title size="sm" text={`${deck().name} · ${cards().length} cards`} />
            <Grid columns={8} minChildWidth={68} gap={2}>
              <Each of={cards()} key="index">
                {name => <GameCard name={name()} size="sm" tone={name() === building().name ? "info" : "neutral"} />}
              </Each>
            </Grid>
          </Col>
          <Card variant="soft" padding={4} gap={2}>
            <Row><ElixirMeter label="Elixir left from a full bar" value={reserve()} /></Row>
            <Caption text={`Spend ${deck().cost} on ${deck().winCondition} and ${building().cost} on ${building().name}. ${building().note}`} />
          </Card>
          <Col gap={2}>
            <Title size="sm" text="Cycle and coverage" />
            <DeckSummary cards={cards()} />
          </Col>
        </Col>
      </If>

      <If when={view() === "matchups"}>
        <Col gap={3}>
          <Col gap={1}>
            <Title size="md" text={`${deck().name} with ${building().name}`} />
            <Caption text="These are simulated matchups, not tournament results. Change the building above to compare, or choose a matchup to inspect a sample battle." />
          </Col>
          <DeckSim cards={cards()} opponent={opponent} />
        </Col>
      </If>

      <If when={view() === "arena"}>
        <Col gap={3}>
          <Col gap={1}>
            <Title size="lg" text="Practice match" />
            <Caption text={`Your lineup: ${deck().name} with ${building().name}. End practice to make another swap.`} />
          </Col>
          <Button label="End practice" variant="outline" action={() => view.set("lineup")} />
          <Arena cards={cards()} opponent={opponent} />
        </Col>
      </If>
      <Caption text="Fan-made practice, not affiliated with Supercell. Approximate arena stats: RoyaleAPI via Open Intelligent UI." />
    </Col>
  );
}
