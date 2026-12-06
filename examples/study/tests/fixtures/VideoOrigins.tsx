import { mount, signal, View } from "nsh";
import { Input, YouTube } from "nsh-intelligent-ui";

function ListeningPractice() {
  const link = signal("");
  return (
    <View class="flex-1">
      <Input label="Video link" value={link()} onChange={link.set} />
      <YouTube video={link()} title="Listening practice" />
    </View>
  );
}

mount(ListeningPractice);
