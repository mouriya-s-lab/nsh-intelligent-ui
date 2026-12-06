import { mount, resource, signal, Storage, Text, View } from "nsh";
import { ChessBoard } from "nsh-intelligent-ui";

function ChessCorrections() {
  const saved = resource(async () => {
    const [score, line, fen, side, mode] = await Promise.all([
      Storage.getItem("score"), Storage.getItem("line"), Storage.getItem("fen"), Storage.getItem("side"), Storage.getItem("mode"),
    ]);
    return { moves: score ? score.split(" ") : [], line: line?.split(" ").filter(Boolean), fen: fen ?? undefined, side, mode };
  });

  return <If when={saved()}>{lesson => {
    const { moves: initial, line, fen, side, mode } = lesson();
    const moves = signal(initial);
    const revisions = signal(0);

    function save(next: string[]) {
      moves.set(next);
      revisions.update(n => n + 1);
      return Storage.setItem("score", next.join(" "));
    }

    return (
      <View class="flex-1">
        <ChessBoard mode={mode === "free" || mode === "computer" || mode === "view" ? mode : "line"}
          side={side === "black" ? "black" : "white"} fen={fen} line={line} moves={moves()} onChange={save} />
        <Text>{`Score revisions: ${revisions()}`}</Text>
      </View>
    );
  }}</If>;
}

mount(ChessCorrections);
