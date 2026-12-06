import { mount, signal, View } from "nsh";
import { Button, Chart, type ChartProps } from "nsh-intelligent-ui";

const deliveries: ChartProps = {
  type: "bar",
  data: [
    { Intake: 20, Shift: "Dawn", Adjustment: -4 },
    { Intake: 60, Shift: "Noon", Adjustment: -8 },
    { Intake: 80, Shift: "Dusk", Adjustment: -2 },
  ],
};

const samples: ChartProps = {
  type: "scatter",
  x: "Minute",
  series: ["Response", "Baseline"],
  data: [
    { Station: "West", Minute: "10", Response: 12, Baseline: 30 },
    { Station: "East", Minute: "15", Response: "20", Baseline: 30 },
    { Station: "South", Minute: "20", Response: 28, Baseline: 10 },
  ],
};

const studyTime: ChartProps = {
  type: "donut",
  series: ["Hours"],
  format: "percent",
  data: [
    { Course: "Lab", Credits: 4, Hours: 3 },
    { Course: "Seminar", Credits: 4, Hours: 6 },
    { Course: "Reading", Credits: 4, Hours: 9 },
  ],
};

function ChartFixture() {
  const chart = signal(deliveries);
  return <View>
    <Button label="Samples" action={() => chart.set(samples)} />
    <Button label="Study time" action={() => chart.set(studyTime)} />
    <Button label="Clear rows" action={() => chart.update(current => ({ ...current, data: [] }))} />
    <Chart type={chart().type} data={chart().data} x={chart().x} series={chart().series} format={chart().format} />
  </View>;
}

mount(ChartFixture);
