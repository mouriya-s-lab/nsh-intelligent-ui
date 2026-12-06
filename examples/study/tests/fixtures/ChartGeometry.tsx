import { mount, signal, View } from "nsh";
import { Button, Chart } from "nsh-intelligent-ui";

const revenue = [
  { Source: "Subscriptions", Amount: 60 },
  { Source: "Workshops", Amount: 40 },
  { Source: "Refunds", Amount: -20 },
];

const timings = [
  { Timestamp: 999_999_999_999_999, "Queue time": 14, "Network transit": 10, "Database query": 12, "Payment authorization": 20, "Checkout processing": 17 },
  { Timestamp: 1_000_000_000_000_000, "Queue time": 15, "Network transit": 10, "Database query": 12, "Payment authorization": 20, "Checkout processing": 18 },
  { Timestamp: 1_000_000_000_000_001, "Queue time": 15, "Network transit": 11, "Database query": 12, "Payment authorization": 19, "Checkout processing": 17 },
  { Timestamp: 1_000_000_000_000_002, "Queue time": 16, "Network transit": 10, "Database query": 13, "Payment authorization": 20, "Checkout processing": 17 },
];

function ChartGeometry() {
  const percent = signal(true);
  const samples = signal(timings.slice(1, 3));
  return <View>
    <View style={{ flexDirection: "row" }}>
      <Button label="Earlier window" action={() => samples.set(timings.slice(0, 3))} />
      <Button label="Later window" action={() => samples.set(timings.slice(1))} />
    </View>
    <Chart type="scatter" data={samples()} x="Timestamp" height={180} />
    <Button label={percent() ? "Show amounts" : "Show shares"} action={() => percent.update(on => !on)} />
    <Chart type="pie" data={revenue} x="Source" format={percent() ? "percent" : "number"} />
  </View>;
}

mount(ChartGeometry);
