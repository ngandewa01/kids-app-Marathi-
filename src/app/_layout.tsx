import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useData } from '../data/store';
import { useContentStartup } from '../features/lessons/useContentStartup';
import { markFirstRender } from '../dev/spikes/startup';
import { useStrings } from '../i18n';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { ErrorState } from '../ui/states/ErrorState';
import { LoadingState } from '../ui/states/LoadingState';
import { colors } from '../ui/theme';
import { useAppFonts } from '../ui/typography/fonts';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts();
  const { t } = useStrings();
  const status = useData((state) => state.status);
  const language = useData((state) => state.language);

  useEffect(() => {
    markFirstRender();
  }, []);

  // Open and update the saved data once. The screens need it, so they wait for it.
  useEffect(() => {
    void useData.getState().init();
  }, []);

  // Load the learning content in the background once the saved data is ready. Nothing here waits
  // for it, and a content problem never stops profiles, settings or the parent area.
  useContentStartup(status === 'ready', language);

  // Wait for the bundled font. If it fails to load, carry on with the phone's own font.
  if (!fontsLoaded && !fontError) return <LoadingState />;
  if (status === 'error') {
    return (
      <ErrorState
        title={t('states.dataErrorTitle')}
        message={t('states.dataErrorMessage')}
        onAction={() => void useData.getState().init()}
      />
    );
  }
  if (status !== 'ready') return <LoadingState label={t('common.loading')} />;

  return (
    <ErrorBoundary>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </ErrorBoundary>
  );
}
