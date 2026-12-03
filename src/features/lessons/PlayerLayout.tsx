import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '../../ui/components/Screen';
import { space, touch } from '../../ui/theme';

type Props = {
  header?: ReactNode;
  /** The step itself. It scrolls if it does not fit (a small phone, or the largest text size). */
  children: ReactNode;
  /** The main action(s). Always visible at the bottom, never inside the scrolling part. */
  footer?: ReactNode;
};

/**
 * The shape of every lesson screen: a header, a body that scrolls only if it must, and a footer
 * that stays put. A child should never have to scroll to find the button that moves the lesson on.
 */
export function PlayerLayout({ header, children, footer }: Props) {
  return (
    <Screen>
      {header}
      <ScrollView testID="player-body" style={styles.body} contentContainerStyle={styles.bodyContent}>
        {children}
      </ScrollView>
      {/* The footer keeps a minimum height so the body does not jump when a button appears. */}
      <View testID="player-footer" style={styles.footer}>
        {footer}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  bodyContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.sm },
  footer: { minHeight: touch.minTarget, gap: space.sm, justifyContent: 'flex-end' },
});
