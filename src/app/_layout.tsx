import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { markFirstRender } from '../dev/spikes/startup';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { LoadingState } from '../ui/states/LoadingState';
import { colors } from '../ui/theme';
import { useAppFonts } from '../ui/typography/fonts';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts();

  useEffect(() => {
    markFirstRender();
  }, []);

  // Wait for the bundled font. If it fails to load, carry on with the phone's own font.
  if (!fontsLoaded && !fontError) return <LoadingState />;

  return (
    <ErrorBoundary>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </ErrorBoundary>
  );
}
