import { Redirect, Stack } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { useSession } from '@/context/session-context';

export default function AuthenticatedAppLayout() {
  const { status, user } = useSession();

  if (status !== 'signedIn' || !user) {
    return <Redirect href="/" />;
  }

  if (user.role === 'manager') {
    if (user.status !== 'active') return <Redirect href="/manager-access" />;
    return <Stack screenOptions={{ headerShown: false }} />;
  }

  return <AppTabs />;
}
