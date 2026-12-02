import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useApp } from '../state/store';
import { colors } from '../theme';

/** Start point: a loading screen, then the welcome flow or home, depending on the profile. */
export default function Index() {
  const ready = useApp((state) => state.ready);
  const profile = useApp((state) => state.profile);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }
  return <Redirect href={profile ? '/home' : '/welcome'} />;
}
