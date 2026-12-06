import { computed, signal } from "nsh";
import {
  Caption, ChessBoard, ChessPiece, Col, Divider, EvalBar, Grid, MoveList,
  PositionSummary, Row, Text, Title,
} from "nsh-intelligent-ui";

const startFen = "rnb1kbnr/pp1p1ppp/4p3/1Np3q1/4P3/8/PPPP1PPP/R1BQKBNR w KQkq - 2 4";
const takeRook = "Nxa8";
const forkLine = ["Nc7+", "Kd8", takeRook] as const;
const rookValueInPawns = 5;

export default function ChessExample() {
  const moves = signal<string[]>([]);
  const turn = () => moves().length % 2 === 0 ? "white" : "black";
  const material = computed(() => moves().at(-1) === takeRook ? rookValueInPawns : 0);

  return (
    <Col gap={4}>
      <Col gap={1}>
        <Title size="lg" text="Fork the king and rook" />
        <Text size="sm" text="Use White’s knight on b5 to give check and attack a rook. After Black replies, take the rook." />
      </Col>
      <Grid columns={2} minChildWidth={312} gap={5}>
        <Col gap={4} class="min-w-0">
          <ChessBoard mode="line" side="white" fen={startFen} line={forkLine} moves={moves()} onChange={moves.set} />
          <Col gap={1}>
            <Title size="md" text="Move history" />
            <MoveList fen={startFen} moves={moves()} />
          </Col>
        </Col>
        <Col gap={4} class="min-w-0">
          <Col gap={1}>
            <EvalBar label="White’s material balance (pawns)" value={material()} />
            <Caption text={material() > 0
              ? "White won the rook on a8. Undo the capture to return to the fork."
              : "Both sides still have all their pieces. The bar counts material, not winning chances."} />
          </Col>
          <Divider />
          <Col gap={2}>
            <Row gap={2}>
              <ChessPiece piece={turn() === "white" ? "wk" : "bk"} size="md" />
              <Title size="md" text={turn() === "white" ? "White’s position" : "Black’s position"} />
            </Row>
            <PositionSummary fen={startFen} moves={moves()} side={turn()} />
          </Col>
        </Col>
      </Grid>
    </Col>
  );
}
