import { mount, signal, View } from "nsh";
import { Arena, Checkbox } from "nsh-intelligent-ui";

const cycle = ["Knight", "Archers", "Arrows", "Minions", "Goblin Gang", "Cannon", "Firecracker", "Skeleton Army"];
const heavy = ["P.E.K.K.A", "Mega Knight", "Royal Recruits", "Electro Giant", "Lava Hound", "Knight", "Archers", "Arrows"];

function ArenaPlacement() {
  const useHeavy = signal(false);
  return <View>
    <Checkbox label="Practice with heavy troops" checked={useHeavy()} onChange={useHeavy.set} />
    <Arena cards={useHeavy() ? heavy : cycle} />
  </View>;
}

mount(ArenaPlacement);
