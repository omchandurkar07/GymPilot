import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/context/session-context';

export default function ManagerLayout() {
  const { status, user } = useSession();

  if (status !== 'signedIn' || !user || user.role !== 'manager') {
    return <Redirect href="/" />;
  }
  if (user.status !== 'active') return <Redirect href="/manager-access" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
