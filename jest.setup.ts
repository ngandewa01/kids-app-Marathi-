/**
 * A small stand-in for Reanimated in tests. The real library needs a phone's native runtime. The app
 * only uses a few simple functions from it, so this keeps animation values and styles inert.
 */
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const sharedValue = <T>(initial: T) => {
    const ref = {
      value: initial,
      get: () => ref.value,
      set: (next: T) => {
        ref.value = next;
      },
    };
    return ref;
  };
  const same = (value: unknown) => value;
  return {
    __esModule: true,
    default: { View },
    useSharedValue: sharedValue,
    useAnimatedStyle: () => ({}),
    withSpring: same,
    withTiming: same,
    withRepeat: same,
  };
});

/** Safe-area insets come from the phone; in tests a plain View stands in for the wrapper. */
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View };
});
