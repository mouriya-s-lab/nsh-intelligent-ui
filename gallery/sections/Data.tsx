import { computed, signal } from "nsh";
import { Caption, Chart, Col, RadioGroup, Row, Table, Text, Title, type ChartRow, type ChartType } from "nsh-intelligent-ui";

const reserve = 5;
const docks = ["Pier", "Market"] as const;
type Dock = (typeof docks)[number];

const counts = {
  Pier: [
    { Time: "07:00", Bikes: 12 },
    { Time: "08:00", Bikes: 8 },
    { Time: "09:00", Bikes: 3 },
    { Time: "10:00", Bikes: 2 },
  ],
  Market: [
    { Time: "07:00", Bikes: 3 },
    { Time: "08:00", Bikes: 5 },
    { Time: "09:00", Bikes: 8 },
    { Time: "10:00", Bikes: 10 },
  ],
} satisfies Record<Dock, readonly ChartRow[]>;

const chartOptions = [
  { value: "line", label: "Line" },
  { value: "bar", label: "Bar" },
] as const satisfies readonly { value: ChartType; label: string }[];

const series = ["Bikes"];
const columns = ["Time", "Bikes", "To add"];

type RestockRow = readonly [time: string, bikes: number, toAdd: number];

export default function DataExample() {
  const dock = signal<Dock>("Pier");
  const chartType = signal<(typeof chartOptions)[number]["value"]>("line");
  const rows = computed(() => counts[dock()].map(({ Time, Bikes }): RestockRow => [Time, Bikes, Math.max(0, reserve - Bikes)]));
  const summary = computed(() => {
    const [time, , toAdd] = rows().reduce((peak, row) => row[2] > peak[2] ? row : peak);
    return `At ${time}, ${dock()} needed **${toAdd} more bikes** to reach its reserve, the largest shortfall that morning.`;
  });

  return (
    <Col gap={5} class="min-w-0">
      <Col gap={1}>
        <Title size="lg" text="Check a bike dock’s reserve" />
        <Text size="sm" color="muted" text={`These illustrative hourly counts show how many bikes were ready to ride. Each dock aims to keep at least ${reserve} bikes available.`} />
      </Col>
      <Row wrap align="start" gap={6}>
        <RadioGroup label="Dock" variant="pills" options={docks} value={dock()} onChange={value => {
          const next = docks.find(name => name === value);
          if (next) dock.set(next);
        }} />
        <RadioGroup label="Chart type" variant="pills" options={chartOptions} value={chartType()} onChange={value => {
          const next = chartOptions.find(option => option.value === value);
          if (next) chartType.set(next.value);
        }} />
      </Row>
      <Col gap={1}>
        <Title size="md" text={`${dock()} · bikes available`} />
        <Chart type={chartType()} data={counts[dock()]} x="Time" series={series} height={152} />
      </Col>
      <Col gap={2}>
        <Title size="md" text="Restock check" />
        <Text size="sm" text={summary()} />
        <Table accessibilityLabel={`${dock()} hourly bike counts and restock needs`} columns={columns} rows={rows()} />
        <Caption text="“To add” is the shortage at each check, not a running total." />
      </Col>
    </Col>
  );
}
