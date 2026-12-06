import { mount, View } from "nsh";
import { Icon, Popover, Text } from "nsh-intelligent-ui";

function SemanticGroups() {
  return (
    <View class="flex-1 gap-4 p-4">
      <Popover trigger={<Text>配送日数</Text>} content={<Text>通常は3営業日です。</Text>} />
      <Popover trigger={<Text>退货期限</Text>} content={<Text>收货后30天内可退货。</Text>} />
      <Popover trigger={<Text>Warranty</Text>} content={<Text>Coverage lasts two years.</Text>} />
      <Popover
        trigger={<Text>Warranty</Text>}
        accessibilityLabel="Extended warranty"
        content={<Text>Registration adds one year.</Text>}
      />
      <Popover
        trigger={<Icon name="info" />}
        accessibilityLabel="Practice instructions"
        content={<Text>Read each word aloud.</Text>}
      />
      <Popover
        trigger={<Icon name="clock" />}
        accessibilityLabel="Review schedule"
        content={<Text>Review again tomorrow.</Text>}
      />
    </View>
  );
}

mount(SemanticGroups);
