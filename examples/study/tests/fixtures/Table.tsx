import { mount, signal } from "nsh";
import { Button, Table } from "nsh-intelligent-ui";

function RoutePicker() {
  const route = signal<"Coast" | "Ridge">("Coast");
  return (
    <Table
      accessibilityLabel="Routes"
      columns={["Route", "Booking"]}
      rows={[
        ["Coast", route() === "Coast" ? "Booked" : <Button label="Book" action={() => route.set("Coast")} />],
        ["Ridge", route() === "Ridge" ? "Booked" : <Button label="Book" action={() => route.set("Ridge")} />],
      ]}
    />
  );
}

mount(RoutePicker);
