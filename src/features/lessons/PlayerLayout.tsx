import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Screen } from '../../ui/components/Screen';
import { space, touch } from '../../ui/theme';

type Props = {
  header?: ReactNode;
  /** The step itself. It scrolls if it does not fit (a small phone, or the largest text size). */
  children: ReactNode;
  /** The main action(s). Always visible at the bottom, never inside the scrolling body. */
  footer?: ReactNode;
};

/**
 * The shape of every lesson screen: a header, a body that scrolls only if it must, and a footer
 * that stays put. A child should never have to scroll to find the button that moves the lesson on.
 * At the largest text size the footer (buttons and a message) could grow past the screen, so it is
 * limited to half the window height and scrolls inside that, rather than squeezing the lesson out.
 */
export function PlayerLayout({ header, children, footer }: Props) {
  const { height } = useWindowDimensions();
  return (
    <Screen>
      {header}
      <ScrollView testID="player-body" style={styles.body} contentContainerStyle={styles.bodyContent}>
        {children}
      </ScrollView>
      {/* The footer keeps a minimum height so the body does not jump when a button appears. */}
      <ScrollView
        testID="player-footer"
        style={[styles.footer, { maxHeight: height * 0.5 }]}
        contentContainerStyle={styles.footerContent}
      >
        {footer}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  bodyContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: space.sm },
  footer: { flexGrow: 0, flexShrink: 0 },
  footerContent: { minHeight: touch.minTarget, gap: space.sm, justifyContent: 'flex-end' },
});
