import { mount, signal, View } from "nsh";
import { Button, Circle, Svg } from "nsh-intelligent-ui";

function DrawingOutput() {
  const enlarged = signal(false);
  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <Svg label="Availability indicator" viewBox="0 0 100 100" width={48} height={48}
        style={[{ width: 80, height: 80 }, [enlarged() && { width: 160, height: 160 }]]}>
        <Circle cx={50} cy={50} r={25} fill="hsl(120deg 100% 50%)" />
      </Svg>
      <Button label={enlarged() ? "Restore indicator size" : "Enlarge indicator"} action={() => enlarged.update(value => !value)} />
    </View>
  );
}

mount(DrawingOutput);
