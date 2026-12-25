import { Text } from "@astryxdesign/core/Text";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// Never applied to a Button: it only shares a declaration with Astryx's destructive Button.
const styles = stylex.create({ alarm: { backgroundColor: colorVars["--color-error"] } });

export default function CollisionPage() {
  return (
    <Text>
      <mark {...stylex.props(styles.alarm)}>unrelated alarm</mark>
    </Text>
  );
}
