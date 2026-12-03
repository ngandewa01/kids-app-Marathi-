import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { ParentGate } from '../../ui/components/ParentGate';
import { Screen } from '../../ui/components/Screen';

/**
 * Everything in the parent area sits behind the grown-up check, including deep links to a
 * single screen. The area locks again when the app goes to the background or the parent leaves.
 */
export default function ParentLayout() {
  const router = useRouter();
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setUnlocked(false);
    });
    return () => subscription.remove();
  }, []);

  if (!unlocked) {
    return (
      <Screen>
        <ParentGate
          onPass={() => setUnlocked(true)}
          onCancel={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </Screen>
    );
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}
