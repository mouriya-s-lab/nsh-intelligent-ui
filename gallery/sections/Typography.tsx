import { signal } from "nsh";
import {
  Badge, Caption, Code, Col, Label, Link, List, ListItem, Markdown, Math,
  Quote, RadioGroup, Row, Text, Title,
} from "nsh-intelligent-ui";

const seconds = 60;
const sampleRate = 48_000;
const bitsPerSample = 16;
const bytesPerSample = bitsPerSample / 8;
const frames = sampleRate * seconds;
const budgetMB = 8;
const bytesPerMB = 1_000_000;
const layouts = ["Mono", "Stereo"] as const;

function megabytes(bytes: number) {
  return `${(bytes / bytesPerMB).toFixed(2)} MB`;
}

export default function TypographyExample() {
  const channels = signal<1 | 2>(2);
  const bytesPerFrame = () => channels() * bytesPerSample;
  const sampleBytes = () => frames * bytesPerFrame();
  const remaining = () => budgetMB * bytesPerMB - sampleBytes();

  return (
    <Col gap={6} class="min-w-0">
      <Col gap={3}>
        <Title size="xl" text={`Fit a field recording into ${budgetMB} MB`} />
        <Quote
          text={`Record ${seconds} seconds of room tone at ${sampleRate / 1000} kHz with ${bitsPerSample}-bit PCM. Choose the channel layout; keep the full take.`}
          cite="Recording brief for this example"
        />
      </Col>

      <Col gap={2}>
        <Label text="Channel layout" />
        <RadioGroup
          accessibilityLabel="Channel layout"
          variant="pills"
          options={layouts}
          value={channels() === 1 ? "Mono" : "Stereo"}
          onChange={layout => channels.set(layout === "Mono" ? 1 : 2)}
        />
        <Row wrap gap={2}>
          <Text size="lg" weight="semibold" tabularNums text={`${megabytes(sampleBytes())} of audio`} />
          <Badge text={remaining() >= 0 ? "Fits the budget" : "Over budget"} color={remaining() >= 0 ? "success" : "warning"} />
        </Row>
        <Markdown text={remaining() >= 0
          ? `Mono leaves **${megabytes(remaining())}** of the sample budget unused.`
          : `Stereo needs **${megabytes(-remaining())} more** than the budget. Switch to mono to keep the full minute.`}
        />
        <Caption text="Uncompressed samples only. File headers and metadata are not included. 1 MB = 1,000,000 bytes." />
      </Col>

      <Col gap={3}>
        <Title size="md" text="How the bytes add up" />
        <List accessibilityLabel="Audio storage calculation" marker="number" items={[
          <ListItem
            title="Count the frames"
            description={`${sampleRate.toLocaleString("en-US")} frames per second × ${seconds} seconds gives ${frames.toLocaleString("en-US")} frames in either layout.`}
          />,
          <ListItem
            title="Size one frame"
            description={`${bitsPerSample} bits is ${bytesPerSample} bytes per sample. ${channels() === 1 ? "Mono stores one sample" : "Stereo stores a left and a right sample"} in each frame, for ${bytesPerFrame()} bytes per frame.`}
          />,
          <ListItem title="Multiply frames by bytes per frame">
            <Math inline tex={`${frames} \\times ${bytesPerFrame()} = ${sampleBytes()}`} />
          </ListItem>,
        ]} />
      </Col>

      <Col gap={2}>
        <Title size="md" text="Check the size in a console" />
        <Code language="JavaScript" code={`const frames = ${sampleRate} * ${seconds};\nconst channels = ${channels()};\nconst sampleBytes = ${bitsPerSample} / 8;\nconst bytes =\n  frames * channels * sampleBytes;\nconsole.log(bytes / 1e6);`} />
        <Link text="Audio file size on MDN" url="https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Audio_concepts#audio_file_size_and_network_bandwidth" />
      </Col>
    </Col>
  );
}
