import { Text } from '@astryxdesign/core/Text';
import * as stylex from '@stylexjs/stylex';

const styles = stylex.create({
  tight: { lineHeight: 1 },
});

/**
 * A style of the project against one of Astryx. The theme sets the line height with a selector of its
 * own, not with a StyleX class that `xstyle` would replace, so only the order of the layers decides.
 */
export function Layered() {
  return <Text xstyle={styles.tight}>layered</Text>;
}
