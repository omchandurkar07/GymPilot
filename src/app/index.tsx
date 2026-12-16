import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { BrandSplash } from '@/components/brand-splash';
import { useSession } from '@/context/session-context';

const MINIMUM_SPLASH_DURATION_MS = 900;

export default function StartupScreen() {
  const { status, user } = useSession();
  const [animationFinished, setAnimationFinished] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAnimationFinished(true), MINIMUM_SPLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  if (status === 'loading' || !animationFinished) return <BrandSplash />;
  if (status === 'signedIn' && user) {
    return (
      <Redirect
        href={
          user.role === 'owner'
            ? '/(app)/home'
            : user.status === 'active'
              ? '/(manager)/home'
              : '/manager-access'
        }
      />
    );
  }
  return <Redirect href="/(auth)/welcome" />;
}
