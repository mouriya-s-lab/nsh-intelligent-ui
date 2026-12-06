import { mount, signal } from "nsh";
import { Button, Carousel, Col, Text } from "nsh-intelligent-ui";

function Host() {
  const deck = signal("Choose a deck");
  return (
    <Col style={{ width: 320 }}>
      <Carousel accessibilityLabel="Study decks" itemWidth={260}>
        <Button block label="Birds" action={() => deck.set("Studying birds")} />
        <Button block label="Trees" action={() => deck.set("Studying trees")} />
      </Carousel>
      <Text text={deck()} />
    </Col>
  );
}

mount(Host);
