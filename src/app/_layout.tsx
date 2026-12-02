import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../state/store';
import { colors } from '../theme';

export default function RootLayout() {
  const init = useApp((state) => state.init);
  useEffect(() => {
    init();
  }, [init]);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}
