import { Canvas, Text, View, batch, computed, effect, signal, type Bounds, type GestureResponderEvent, type ViewRef, type ViewStyle } from "nsh";
import { Button, Select } from "nsh/base";
import type { Look } from "../appearance";
import { findCard } from "./cards";
import { ARCHETYPES } from "./sim";
import { Battle, HEIGHT, WIDTH, clamp, type Position } from "./arena/battle";
import { battlefield, terrain } from "./arena/field";

export type ArenaProps = Look & { cards: readonly string[]; opponent?: string };

const opponents = ARCHETYPES.map(({ name }) => ({ value: name, title: name }));
const slots = [0, 1, 2, 3] as const;
const drawInterval = 1 / 30;
const placementErrors = { elixir: "Not enough elixir", zone: "Outside the deployment zone", finished: "Match finished" };
const aimActions = [
  { name: "left", label: "Aim one tile left" }, { name: "right", label: "Aim one tile right" },
  { name: "up", label: "Aim one tile up" }, { name: "down", label: "Aim one tile down" },
  { name: "deploy", label: "Deploy the selected card" },
];
const layer: ViewStyle = { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" };
const controlClass = "rounded-full border border-border bg-card px-3 py-2 focus-visible:ring-2 focus-visible:ring-ring";
const smallLabel = { color: "#c5cfda", fontSize: 11, fontWeight: 600 } as const;

function Match(props: { game: Battle; opponent: string; changeOpponent: (name: string) => void; restart: () => void }) {
  const redraw = signal(0);
  const selected = signal<number | null>(null);
  const aim = signal<Position>({ x: 3.5, y: 22.5 });
  const preview = signal<Position | null>(null);
  const focused = signal(false);
  let field: Bounds | undefined, tray: Bounds | undefined, boardRef: ViewRef | undefined;
  const handBounds: (Bounds | undefined)[] = [];
  let drag: { slot: number; finger: number; game: Battle } | null = null;
  const current = () => { redraw(); return props.game; };
  const seconds = computed(() => current().secondsLeft);
  const clock = computed(() => `${Math.floor(seconds() / 60)}:${String(seconds() % 60).padStart(2, "0")}`);
  const stage = computed(() => { const g = current(); return g.overtime ? "OVERTIME" : g.time >= 120 ? "2× ELIXIR" : "BATTLE"; });
  const elixir = computed(() => Math.floor(current().players[0].elixir));
  const enemyElixir = computed(() => Math.floor(current().players[1].elixir));
  const crowns = computed(() => `${current().players[0].crowns}–${current().players[1].crowns}`);
  const message = computed(() => current().message);
  const result = computed(() => current().result);
  const next = computed(() => current().players[0].queue[0].name);
  const cards = slots.map(i => computed(() => current().players[0].hand[i]));
  const chosen = computed(() => { const i = selected(); return i === null ? null : cards[i](); });
  const target = () => preview() ?? aim();
  const placementError = computed(() => {
    const card = chosen();
    return card ? current().placementError(0, card, target()) : null;
  });
  const announceAim = computed(() => {
    const card = chosen();
    if (!card) return "Select a card in your hand first.";
    const p = target(), error = placementError();
    return `${card.name}, column ${Math.floor(p.x) + 1}, row ${Math.floor(p.y) + 1}. ${error === null ? "Placement allowed" : placementErrors[error]}.`;
  });

  effect(() => {
    const game = props.game;
    drag = null; selected.set(null); preview.set(null); aim.set({ x: 3.5, y: 22.5 });
    let last: number | undefined, sinceDraw = 0, handle: number;
    function frame(now: number) {
      const dt = Math.min((now - (last ?? now)) / 1000, 0.05);
      last = now;
      const substeps = Math.ceil(dt / 0.025);
      for (let i = 0; i < substeps; i++) game.step(dt / substeps);
      sinceDraw += dt;
      if (sinceDraw >= drawInterval || game.result) {
        sinceDraw %= drawInterval;
        redraw.update(n => n + 1);
      }
      if (!game.result) handle = requestAnimationFrame(frame);
    }
    handle = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(handle); drag = null; };
  });

  function place(slot: number, at: Position) {
    const g = props.game;
    batch(() => {
      switch (g.play(0, slot, at)) {
        case "placed": selected.set(null); break;
        case "elixir": g.announce("Not enough elixir"); break;
        case "zone": g.announce("Can't place there"); break;
        case "finished": return;
      }
      redraw.update(n => n + 1);
    });
  }

  function aimAction(action: string) {
    const s = selected();
    if (s === null || props.game.result) return;
    const p = aim();
    switch (action) {
      case "left": case "ArrowLeft": aim.set({ x: clamp(p.x - 1, 0.5, WIDTH - 0.5), y: p.y }); break;
      case "right": case "ArrowRight": aim.set({ x: clamp(p.x + 1, 0.5, WIDTH - 0.5), y: p.y }); break;
      case "up": case "ArrowUp": aim.set({ x: p.x, y: clamp(p.y - 1, 0.5, HEIGHT - 0.5) }); break;
      case "down": case "ArrowDown": aim.set({ x: p.x, y: clamp(p.y + 1, 0.5, HEIGHT - 0.5) }); break;
      case "deploy": place(s, target()); break;
    }
  }

  function dropPosition(slot: number, touch: GestureResponderEvent): Position | null {
    const cell = handBounds[slot];
    if (!field || !tray || !cell || !field.size.width || !field.size.height) return null;
    const x = WIDTH * (tray.origin.x + cell.origin.x + touch.locationX - field.origin.x) / field.size.width;
    const y = HEIGHT * (tray.origin.y + cell.origin.y + touch.locationY - field.origin.y) / field.size.height;
    return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT ? { x, y } : null;
  }

  return <View class="gap-2">
    <View class="flex-row flex-wrap items-center gap-2">
      <Text class="text-xs font-semibold text-muted-foreground">Opponent</Text>
      <Select items={opponents} value={props.opponent} accessibilityLabel="Arena opponent" onChange={({ value }) => { if (value !== null) props.changeOpponent(value); }}
        trigger={<View class={controlClass}><Text class="text-sm text-card-foreground">{props.opponent} ▾</Text></View>}
        popupClass="rounded-lg border border-border bg-popover p-1" itemClass="rounded-md px-3 py-2 text-popover-foreground focus:bg-accent selected:bg-secondary" />
      <Button class={controlClass} onPress={props.restart} accessibilityLabel="Restart match"><Text class="text-sm text-card-foreground">Restart</Text></Button>
    </View>
    <View style={{ alignSelf: "center", width: "100%", maxWidth: 400, backgroundColor: "#1c2835", borderRadius: 14, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 7, gap: 6 }}>
        <View style={{ flex: 1, minWidth: 0 }}><Text style={smallLabel}>{props.opponent}</Text><Text style={{ color: "#ffb5a9", fontSize: 12 }}>{current().players[1].crowns} crowns · {enemyElixir()} elixir</Text></View>
        <View style={{ alignItems: "center" }}><Text role="timer" accessibilityLabel="Time remaining" style={{ color: "#fff8e5", fontWeight: 700, fontSize: 21, fontVariant: ["tabular-nums"] }}>{clock()}</Text><Text style={{ ...smallLabel, fontSize: 9 }}>{stage()}</Text></View>
        <View style={{ flex: 1, alignItems: "flex-end" }}><Text style={smallLabel}>You</Text><Text style={{ color: "#b3daff", fontSize: 12 }}>{current().players[0].crowns} crowns</Text></View>
      </View>
      <View onLayout={({ bounds }) => { field = bounds; }} style={{ position: "relative", width: "100%", aspectRatio: WIDTH / HEIGHT }}>
        <Canvas draw={terrain} accessibilityElementsHidden style={{ ...layer, pointerEvents: "none" }} />
        <Canvas ref={ref => { boardRef = ref; }} style={{ ...layer, cursor: "crosshair" }} focusVisibleStyle={{ outlineWidth: 2, outlineColor: "#ffe69e", outlineOffset: -3 }}
          accessible role="button" disabled={result() !== null} accessibilityLabel="Battlefield" accessibilityValue={{ text: announceAim() }}
          accessibilityHint="Select a card, then tap a location. With a keyboard use the arrow keys to aim, then press Enter."
          accessibilityActions={aimActions} onAccessibilityAction={({ actionName }) => aimAction(actionName)}
          onFocus={() => focused.set(true)} onBlur={() => focused.set(false)} onKeyDown={({ key }) => aimAction(key)} captureKeys={["left", "right", "up", "down"]}
          onPress={e => {
            const slot = selected();
            if (slot === null) return;
            if (e.clickCount === 0) place(slot, target());
            else if (field?.size.width && field.size.height) place(slot, { x: WIDTH * e.position.x / field.size.width, y: HEIGHT * e.position.y / field.size.height });
          }}
          draw={(ctx, size) => battlefield(ctx, size, current(), chosen(), preview() || focused() ? target() : null, placementError() === null)} />
        <If when={message() && !result()}><View accessibilityLiveRegion="polite" style={{ position: "absolute", top: "34%", alignSelf: "center", pointerEvents: "none", backgroundColor: "#172430ed", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}><Text style={{ color: "white", fontWeight: 600 }}>{message()}</Text></View></If>
        <If when={result()}><View style={{ ...layer, alignItems: "center", justifyContent: "center", backgroundColor: "#14202cbb", gap: 8 }}>
          <Text accessibilityLiveRegion="polite" style={{ color: "#fff8e5", fontWeight: 700, fontSize: 28 }}>{result()}</Text>
          <Text style={{ color: "white", fontSize: 16 }}>{crowns()} vs {props.opponent}</Text>
          <Button class="rounded-full bg-primary px-5 py-2 focus-visible:ring-2" onPress={props.restart}><Text class="font-semibold text-primary-foreground">Play again</Text></Button>
        </View></If>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingVertical: 7 }}>
        <Text style={smallLabel}>Elixir</Text>
        <View role="progressbar" accessible accessibilityLabel="Your elixir" accessibilityValue={{ min: 0, max: 10, now: elixir() }} style={{ flex: 1, borderRadius: 3, overflow: "hidden", height: 6, backgroundColor: "#41425a" }}>
          <View style={{ width: `${Math.floor(current().players[0].elixir * 10)}%`, height: 6, backgroundColor: "#db8ddd" }} />
        </View>
        <Text style={{ ...smallLabel, color: "#f2baf2" }}>{elixir()}/10</Text>
      </View>
      <View onLayout={({ bounds }) => { tray = bounds; }} style={{ flexDirection: "row", gap: 4, paddingHorizontal: 6 }}>
        <Each of={slots}>{slot => {
          const i = slot(), card = cards[i];
          const affordable = computed(() => elixir() >= card().cost);
          return <View accessible role="button" disabled={result() !== null} accessibilityLabel={`${card().name}, ${card().cost} elixir${affordable() ? "" : ", not enough elixir"}`}
            accessibilityState={{ selected: selected() === i }} accessibilityHint="Select, then choose a battlefield location, or drag this card onto the battlefield."
            focusVisibleStyle={{ outlineWidth: 2, outlineColor: "#f5da92" }} onLayout={({ bounds }) => { handBounds[i] = bounds; }}
            style={{ flex: 1, minWidth: 0, minHeight: 66, borderWidth: 2, borderRadius: 7, borderColor: selected() === i ? "#95c9fe" : "#415366", backgroundColor: selected() === i ? "#304f70" : "#293a49", opacity: affordable() ? 1 : 0.66, cursor: "grab" }}
            onPress={e => { selected.set(i); if (e.clickCount === 0) boardRef?.focus(); }}
            onStartShouldSetResponder={() => !props.game.result && drag === null}
            onResponderGrant={e => { selected.set(i); drag = { slot: i, finger: e.identifier, game: props.game }; return true; }}
            onResponderMove={e => { if (drag?.slot === i && drag.finger === e.identifier) preview.set(dropPosition(i, e)); }}
            onResponderRelease={e => {
              const d = drag; drag = null; preview.set(null);
              if (d?.slot !== i || d.finger !== e.identifier || d.game !== props.game) return;
              const p = dropPosition(i, e); if (p) place(i, p);
            }}
            onResponderTerminationRequest={() => false} onResponderTerminate={() => { drag = null; preview.set(null); }}>
            <View style={{ pointerEvents: "none", alignItems: "center", justifyContent: "center", padding: 4, gap: 3 }}>
              <View style={{ width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ color: "#f0b5f6", fontSize: 14, fontWeight: 700 }}>{card().cost}</Text>
                <Text style={{ color: "#c9dff4", fontSize: 10, fontWeight: 700 }}>{card().mark}</Text>
              </View>
              <Text style={{ color: "#f2f3ec", textAlign: "center", fontWeight: 600, fontSize: 11 }}>{card().name}</Text>
            </View>
          </View>;
        }}</Each>
      </View>
      <Text style={{ ...smallLabel, paddingHorizontal: 10, paddingVertical: 7 }}>Next: {next()}</Text>
    </View>
    <Text class="text-xs text-muted-foreground">Tap a card, then tap the arena or drag the card into place. Fan-made arena with simplified rules and stats.</Text>
  </View>;
}

export function Arena(props: ArenaProps) {
  const opponent = signal("Hog Cycle");
  const run = signal(0);
  effect(() => {
    const name = props.opponent?.toLowerCase();
    opponent.set(opponents.find(item => item.value.toLowerCase() === name)?.value ?? "Hog Cycle");
  });
  const deck = computed(() => props.cards.filter(Boolean), { equals: (a, b) => a.length === b.length && a.every((c, i) => c === b[i]) });
  const match = computed(() => {
    const names = deck();
    if (names.length < 8) return null;
    run();
    const canonical: string[] = [];
    for (const name of names) { const card = findCard(name); if (card) canonical.push(card.name); }
    return new Battle(canonical, opponent());
  });
  return <View class={props.class} style={props.style}>
    <If when={match()} else={<Text class="text-sm text-muted-foreground">Add 8 cards to battle.</Text>}>
      {game => <Match game={game()} opponent={opponent()} changeOpponent={opponent.set} restart={() => run.update(n => n + 1)} />}
    </If>
  </View>;
}
