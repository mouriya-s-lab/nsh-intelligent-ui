import { mount, signal, Storage, Text } from "nsh";
import { Button, Form, RadioGroup, Select } from "nsh-intelligent-ui";

const courses = [
  { value: "verbs", label: "Verb drills" },
  { value: "kanji", label: "Kanji practice" },
  { value: "seminar", label: "Members seminar" },
];
const sessions = [
  { value: "morning", label: "Morning session" },
  { value: "evening", label: "Evening session" },
];

function StudyBooking() {
  const course = signal("");
  const session = signal("");
  const nextTerm = signal(false);
  const requests = signal(0);
  let bookings = 0;

  function chooseCourse(value: string) {
    requests.set(requests() + 1);
    if (value !== "seminar") course.set(value);
  }

  function chooseSession(value: string) {
    requests.set(requests() + 1);
    session.set(value);
  }

  return (
    <Form onSubmit={(values) => Storage.setItem(`booking-${++bookings}`, JSON.stringify(values))}>
      <Button label="Show next term" action={() => nextTerm.set(true)} />
      <Select name="course" label="Course" placeholder="Choose a course" rules={{ required: true }}
        options={nextTerm() ? courses.slice(1) : courses} value={course()} onChange={chooseCourse} />
      <RadioGroup name="session" label="Session" rules={{ required: true }}
        options={nextTerm() ? sessions.slice(1) : sessions} value={session()}
        onChange={course() ? chooseSession : undefined} />
      <Text>{`Draft: ${course() || "none"} / ${session() || "none"}`}</Text>
      <Text>{`Choice requests: ${requests()}`}</Text>
      <Button label="Book session" />
    </Form>
  );
}

mount(StudyBooking);
