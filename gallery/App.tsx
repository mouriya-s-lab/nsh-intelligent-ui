import { mount, signal, computed, View, Text, Scroll, windowSize, colorScheme, setColorScheme, type JSX } from "nsh";
import { Button as NavButton } from "nsh/base";
import { Button, Caption, Code, Link, Select, Title, componentGroups, componentNotes, type ComponentGroup } from "nsh-intelligent-ui";
import LayoutExample from "./sections/Layout";
import TypographyExample from "./sections/Typography";
import ControlsExample from "./sections/Controls";
import MediaExample from "./sections/Media";
import DataExample from "./sections/Data";
import PlayExample from "./sections/Play";
import DrawingExample from "./sections/Drawing";
import ChessExample from "./sections/Chess";
import DecksExample from "./sections/Decks";

const examples = {
  Layout: LayoutExample, Typography: TypographyExample, Controls: ControlsExample,
  Media: MediaExample, Data: DataExample, Play: PlayExample, Drawing: DrawingExample,
  Chess: ChessExample, Decks: DecksExample,
} satisfies Record<ComponentGroup, () => JSX.Element>;

function isGroup(name: string): name is ComponentGroup {
  return Object.hasOwn(componentGroups, name);
}
const groups = Object.keys(componentGroups).filter(isGroup);
const total = groups.reduce((n, group) => n + componentGroups[group].length, 0);
const root = "https://github.com/mouriya-s-lab/nsh-intelligent-ui";
const eyebrow = "text-[11px] font-semibold uppercase tracking-[1.3px] text-muted-foreground";
const groupNo = (group: ComponentGroup) => String(groups.indexOf(group) + 1).padStart(2, "0");

function Specimen(props: { group: ComponentGroup }) {
  const group = props.group;
  const Example = examples[group];
  const notes = componentGroups[group].flatMap(name => {
    const text = componentNotes[name];
    return text ? [{ name, text }] : [];
  });
  return <Scroll class="min-w-0 min-h-0 flex-1" contentClass="items-center pb-12" accessibilityLabel={`${group} examples`}>
    <View class="w-full max-w-[840px] min-w-0 gap-5" style={{ padding: windowSize().width < 680 ? 16 : 32 }}>
      <View class="gap-1">
        <Text class={eyebrow}>{`Specimen ${groupNo(group)} / ${String(groups.length).padStart(2, "0")}`}</Text>
        <Title text={group} size="2xl" />
        <Caption text={componentGroups[group].join("  ·  ")} />
      </View>
      <View class="w-full min-w-0 gap-3 rounded-xl border border-border bg-card p-4"><Example /></View>
      <View class="gap-3 border-t border-border pt-4">
        <Text class={eyebrow}>Developer notes</Text>
        <Link text={`Read ${group}.tsx on GitHub`} url={`${root}/blob/main/gallery/sections/${group}.tsx`} />
        <Each of={notes}>{note => <View class="gap-0.5">
          <Text class="font-semibold text-sm text-foreground">{note().name}</Text>
          <Caption text={note().text} />
        </View>}</Each>
        <If when={!notes.length}><Caption text="This group has no additional host-specific notes." /></If>
      </View>
    </View>
  </Scroll>;
}

function Gallery() {
  const section = signal<ComponentGroup>("Layout");
  const install = signal(false);
  const wide = computed(() => windowSize().width >= 760);
  return <View class="flex-1 min-h-0 bg-background text-foreground">
    <View class="flex-row flex-wrap items-center gap-2 border-b border-border px-4 py-3">
      <View class="min-w-0 grow gap-0.5"><Text class={eyebrow}>NSH  /  Component field guide</Text><Title text="Intelligent UI" size="lg" /></View>
      <Button label={install() ? "Close install" : "Install"} size="sm" variant="outline" action={() => install.update(v => !v)} />
      <Button label={colorScheme() === "dark" ? "Light mode" : "Dark mode"} size="sm" variant="ghost" action={() => setColorScheme(colorScheme() === "dark" ? "light" : "dark")} />
    </View>
    <If when={install()}><View class="gap-2 border-b border-border bg-muted p-3">
      <Text class="text-sm font-semibold text-foreground">Use these components in your own NSH app</Text>
      <Code language="sh" code="nsh add github:mouriya-s-lab/nsh-intelligent-ui" />
      <Link text="TSX module and usage" url={root} />
    </View></If>
    <View class={wide() ? "min-h-0 flex-1 flex-row" : "min-h-0 flex-1"}>
      <If when={wide()} else={<View class="border-b border-border px-4 py-2"><Select accessibilityLabel="Component group" options={groups} value={section()} onChange={name => { if (isGroup(name)) section.set(name); }} /></View>}>
        <Scroll class="w-[216px] shrink-0 border-r border-border" contentClass="gap-1 p-3" accessibilityLabel="Component groups">
          <View class="gap-1 px-2 pb-3 pt-1"><Text class={eyebrow}>Library index</Text><Caption text={`${total} components · ${groups.length} groups`} /></View>
          <Each of={groups}>{item => <NavButton accessibilityLabel={item()} selected={section() === item()} onPress={() => section.set(item())}
            class={`min-h-10 flex-row items-center gap-2 rounded-md px-2 ${section() === item() ? "bg-accent" : "hover:bg-muted"}`}>
            <Text class="font-mono text-xs text-muted-foreground">{groupNo(item())}</Text>
            <Text class="grow text-sm font-semibold text-foreground">{item()}</Text>
            <Text class="text-xs text-muted-foreground">{String(componentGroups[item()].length)}</Text>
          </NavButton>}</Each>
        </Scroll>
      </If>
      <Each of={[section()]}>{item => <Specimen group={item()} />}</Each>
    </View>
  </View>;
}

mount(Gallery);
