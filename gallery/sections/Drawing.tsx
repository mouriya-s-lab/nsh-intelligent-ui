import { signal } from "nsh";
import {
  Box, Button, Caption, Circle, Col, Ellipse, G, Line, Path, Polygon, Polyline,
  Rect, Row, Slider, Svg, SvgText, Text, Title,
} from "nsh-intelligent-ui";

const innerRadius = 12;
const plane = "matrix(2.88 .55 -.99 1.6 204 123)";
const upX = -0.495;
const upY = -1.44;

function raised(z: number) {
  return `translate(${upX * z} ${upY * z})`;
}

function frontFace(y: number, z: number) {
  return `matrix(1 0 ${-upX} ${-upY} ${upX * z} ${y + upY * z})`;
}

function upright(x: number, y: number) {
  return `matrix(.93 -.32 ${-upX} ${-upY} ${x} ${y})`;
}

type BlockProps = { x: number; y: number; width: number; depth: number; base: number; height: number; cap: string };

function Block(props: BlockProps) {
  const { x, y, width, depth, base, height } = props;
  const right = x + width, front = y + depth;
  const u = upX * height, v = upY * height;
  return (
    <G transform={raised(base)}>
      <Polygon points={`${right},${y} ${right + u},${y + v} ${right + u},${front + v} ${right},${front}`}
        fill="muted" stroke="ink" strokeWidth={0.32} />
      <Polygon points={`${x},${front} ${x + u},${front + v} ${right + u},${front + v} ${right},${front}`}
        fill="border" stroke="muted" strokeWidth={0.32} />
      <Rect x={x + u} y={y + v} width={width} height={depth} fill={props.cap} stroke="muted" strokeWidth={0.36} />
    </G>
  );
}

const graduations = Array.from({ length: 46 }, (_, mm) => {
  const length = mm % 10 === 0 ? 3.8 : mm % 5 === 0 ? 2.8 : 1.4;
  return `M ${mm} -10 v ${length}`;
}).join(" ");

function ThumbScrew(props: { x: number; y: number; z: number }) {
  return (
    <G transform={`${raised(props.z)} ${upright(props.x, props.y)}`}>
      <Path d="M -2.5 -2.4 L -2.5 -.8 C -2.5 1 2.5 1 2.5 -.8 L 2.5 -2.4 Z" fill="border" stroke="muted" strokeWidth={0.32} />
      <Path d="M -1.8 -1.7 v 1.3 M -1 -.95 v 1 M 0 -.9 v 1.1 M 1 -.95 v 1 M 1.8 -1.7 v 1.3" stroke="muted" strokeWidth={0.28} />
      <Ellipse cx={0} cy={-2.4} rx={2.5} ry={1.25} fill="surface" stroke="muted" strokeWidth={0.32} />
      <Line x1={-1.3} y1={-2.1} x2={1.3} y2={-2.7} stroke="ink" strokeWidth={0.32} />
    </G>
  );
}

function CompassFigure(props: { radius: number; marked: number | null; sheetLabel: string }) {
  return (
    <Svg viewBox="0 0 420 250" style={{ maxWidth: 500 }}
      label={`Beam compass on a drawing board. The center pin stays fixed; the pencil is ${props.radius} mm away. ${props.sheetLabel}`}>
      <G transform={plane}>
        <Block x={-50} y={-43} width={101} depth={86} base={-3.2} height={3} cap="surface-strong" />
        <Rect x={-46} y={-39} width={93} height={78} rx={0.6} fill="surface" stroke="border" strokeWidth={0.45} />
        <Path d="M -48 -41 h 10 l -10 10 Z M 49 41 h -10 l 10 -10 Z" fill="border" stroke="muted" strokeWidth={0.35} />
        <Path d="M -47 -39.5 l 1.5 -1 M 46 40.3 l 1.6 -1" stroke="muted" strokeWidth={0.5} />
        <Circle cx={0} cy={0} r={innerRadius} fill="none" stroke="muted" strokeWidth={0.55} />
        <Circle cx={0} cy={0} r={props.marked ?? 0} fill="none" stroke="ink" strokeWidth={0.64} />
        <Path d="M -7 -2 L 46 -2 L 47 2 L -7 2 Z" fill="ink" opacity={0.075} />
        <Circle cx={0} cy={0} r={0.65} fill="ink" />
        <G transform={upright(0, 0)}>
          <Path d="M -1.7 -12 H 1.7 V -4.8 L 0 0 L -1.7 -4.8 Z" fill="border" stroke="ink" strokeWidth={0.4} />
          <Line x1={0.45} y1={-11} x2={0.45} y2={-4.4} stroke="muted" strokeWidth={0.32} />
        </G>
        <Block x={-6} y={-10} width={53} depth={5} base={11} height={6} cap="surface" />
        <G transform={raised(17)}>
          <Path d={graduations} stroke="ink" strokeWidth={0.27} />
          <Polyline points="-6,-5.6 46.3,-5.6 46.3,-10" stroke="border" strokeWidth={0.34} />
        </G>
        <G transform={frontFace(-5, 17)}>
          <SvgText x={10} y={4.5} text="10" size={3.85} anchor="middle" fill="ink" />
          <SvgText x={20} y={4.5} text="20" size={3.85} anchor="middle" fill="ink" />
          <SvgText x={30} y={4.5} text="30" size={3.85} anchor="middle" fill="ink" />
          <SvgText x={40} y={4.5} text="40" size={3.85} anchor="middle" fill="ink" />
        </G>
        <Block x={-4} y={-9} width={8} depth={11.5} base={10} height={7.3} cap="surface-strong" />
        <ThumbScrew x={0} y={-2.6} z={17.3} />
        <G transform={`translate(${props.radius} 0)`}>
          <G transform={upright(0, 0)}>
            <Path d="M -2.1 -12 H 2.1 V -5.5 L .55 -1.6 H -.55 L -2.1 -5.5 Z" fill="surface-strong" stroke="muted" strokeWidth={0.36} />
            <Polygon points="-.55,-1.6 .55,-1.6 0,0" fill="ink" />
            <Path d="M -2.1 -12 H 2.1 V -5.5 L .7 -6.2 L -.7 -5.5 L -2.1 -6.2 Z" fill="info" />
          </G>
          <Block x={-4} y={-7} width={8} depth={10} base={10} height={7.3} cap="surface-strong" />
          <G transform={raised(17.3)}>
            <Polygon points="-1.15,-6.35 0,-9.7 1.15,-6.35" fill="info" />
          </G>
          <ThumbScrew x={2} y={-3.6} z={17.3} />
          <G transform={upright(0, 0)}>
            <Path d="M -2.1 -29 H 2.1 V -17.3 C 2.1 -15.8 -2.1 -15.8 -2.1 -17.3 Z" fill="info" stroke="ink" strokeWidth={0.36} />
            <Line x1={-0.75} y1={-28.8} x2={-0.75} y2={-16.5} stroke="surface" strokeWidth={0.45} opacity={0.65} />
            <Ellipse cx={0} cy={-29} rx={2.1} ry={1.05} fill="surface-strong" stroke="muted" strokeWidth={0.32} />
            <Ellipse cx={0} cy={-29} rx={0.63} ry={0.34} fill="ink" />
          </G>
        </G>
      </G>
    </Svg>
  );
}

export default function DrawingExample() {
  const radius = signal(28);
  const marked = signal<number | null>(null);
  const sheetLabel = () => {
    const outer = marked();
    return outer === null
      ? `On paper: ${innerRadius * 2} mm inner circle only.`
      : `On paper: ${innerRadius * 2} mm inside diameter, ${outer * 2} mm outside diameter.`;
  };
  return (
    <Col gap={4}>
      <Col gap={1}>
        <Title size="lg" text="Lay out a paper ring" />
        <Text size="sm" text="The inner circle is already marked. Slide the pencil along the beam, then scribe the outer edge from the same center pin." />
      </Col>
      <Box border radius="lg" background="surface-strong">
        <CompassFigure radius={radius()} marked={marked()} sheetLabel={sheetLabel()} />
      </Box>
      <Col gap={2}>
        <Slider label="Pin-to-pencil radius" min={16} max={36} step={1} value={radius()} unit=" mm" onChange={radius.set} />
        <Text size="sm" tabularNums text={`At this setting: ${radius() * 2} mm outside diameter · ${radius() - innerRadius} mm ring width.`} />
      </Col>
      <Col gap={2}>
        <Row gap={2} wrap>
          <Button label={marked() === null ? "Scribe outer circle" : "Redraw outer circle"} disabled={marked() === radius()} action={() => marked.set(radius())} />
          <Button label="Erase outer circle" variant="outline" disabled={marked() === null} action={() => marked.set(null)} />
        </Row>
        <Caption text={sheetLabel()} />
      </Col>
    </Col>
  );
}
