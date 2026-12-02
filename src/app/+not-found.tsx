import { useRouter } from 'expo-router';
import { useStrings } from '../i18n';
import { ErrorState } from '../ui/states/ErrorState';

/** Shown for any address the app does not have a screen for. */
export default function NotFound() {
  const router = useRouter();
  const { t } = useStrings();
  return (
    <ErrorState
      title={t('states.notFoundTitle')}
      message={t('states.notFoundMessage')}
      actionLabel={t('states.goHome')}
      onAction={() => router.replace('/')}
    />
  );
}
