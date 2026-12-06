import { mount, Scroll, signal } from "nsh";
import { Checkbox, DeckSim } from "nsh-intelligent-ui";

function Deck() {
  const antiAir = signal(true);
  return (
    <Scroll class="flex-1">
      <Checkbox label="Use anti-air defenders" checked={antiAir()} onChange={antiAir.set} />
      <DeckSim opponent="Lava Loon" cards={[
        "Hog Rider", antiAir() ? "Musketeer" : "Knight", "Ice Golem", "Cannon",
        antiAir() ? "Ice Spirit" : "Bomber", "Skeletons", "Fireball", "The Log",
      ]} />
    </Scroll>
  );
}

mount(Deck);
