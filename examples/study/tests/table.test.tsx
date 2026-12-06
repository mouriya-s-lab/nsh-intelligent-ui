import { expect, open, test, type AccessibilityNode } from "nsh/test";

function tableRows(node: AccessibilityNode | null): string[][] {
  if (!node) return [];
  if (node.role === "row") return [node.children.map((cell) => cell.name)];
  return node.children.flatMap(tableRows);
}

test("Booking a route moves the button to the other row's booking cell", async () => {
  const app = await open("./fixtures/Table.tsx");
  const rows = () => tableRows(app.accessibility("role:table[Routes]"));
  const book = "role:cell[Book] >> role:button[Book]";
  const coastBooked = [["Route", "Booking"], ["Coast", "Booked"], ["Ridge", "Book"]];
  expect(rows()).toEqual(coastBooked);

  await app.press(book);
  expect(rows()).toEqual([["Route", "Booking"], ["Coast", "Book"], ["Ridge", "Booked"]]);

  await app.press(book);
  expect(rows()).toEqual(coastBooked);
});
