import { mount, signal, View } from "nsh";
import { ChessBoard, MoveList } from "nsh-intelligent-ui";

function Chess() {
  const moves = signal(["e4", "d5"]);
  return (
    <View class="flex-1">
      <ChessBoard mode="free" moves={moves()} onChange={moves.set} />
      <MoveList moves={moves()} />
    </View>
  );
}

mount(Chess);
