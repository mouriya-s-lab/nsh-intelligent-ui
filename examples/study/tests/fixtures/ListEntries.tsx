import { mount, signal } from "nsh";
import { Button, Col, List, ListItem, Text } from "nsh-intelligent-ui";

function FieldStudies() {
  const course = signal("");
  const booking = signal("");
  return (
    <Col>
      <List accessibilityLabel="Courses" marker="number" items={
        ["Bird calls", "Tree rings"].map(title => (
          <ListItem title={title}>
            <Button label="View sessions" action={() => course.set(title)} />
          </ListItem>
        ))
      } />
      <If when={course()}>
        {title => (
          <List accessibilityLabel={`${title()} sessions`} timeline items={
            ["09:00", "14:30"].map(time => (
              <ListItem marker={time} title="Guided practice">
                <Button label="Book" action={() => booking.set(`Booked ${title()} at ${time}`)} />
              </ListItem>
            ))
          } />
        )}
      </If>
      <Text text={booking()} />
    </Col>
  );
}

mount(FieldStudies);
