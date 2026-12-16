import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { ApiError } from '@/services/api-client';
import {
  login as apiLogin,
  logout as apiLogout,
  getCurrentUser,
  completeSocialRegistration as apiCompleteSocialRegistration,
  registerManager as apiRegisterManager,
  signInWithSocialAuthorization as apiSocialSignIn,
  signInWithGoogleIdToken as apiGoogleSignIn,
  refreshSession,
  registerOwner as apiRegisterOwner,
  completeOwnerProfile as apiCompleteOwnerProfile,
  updateAccountProfile as apiUpdateAccountProfile,
  type AuthSession,
  type AuthUser,
  type ManagerRegistration,
  type OwnerRegistration,
  type SocialProvider,
  type SocialRegistrationDetails,
  type SocialRegistrationProfile,
} from '@/services/auth-api';
import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
  shouldRememberRefreshToken,
} from '@/services/refresh-token-storage';
import { signOutFromGoogle } from '@/services/google-sign-in';

type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

type SessionContextValue = {
  status: SessionStatus;
  user: AuthUser | null;
  accessToken: string | null;
  startupError: string | null;
  pendingSocialRegistration: SocialRegistrationProfile | null;
  signIn: (email: string, password: string, remember?: boolean) => Promise<void>;
  signInWithSocialAuthorization: (
    provider: SocialProvider,
    authorization: { clientId: string; code: string; codeVerifier: string; redirectUri: string },
  ) => Promise<boolean>;
  signInWithGoogleIdToken: (idToken: string) => Promise<boolean>;
  completeSocialRegistration: (input: SocialRegistrationDetails) => Promise<void>;
  clearPendingSocialRegistration: () => void;
  registerOwner: (input: OwnerRegistration, remember?: boolean) => Promise<void>;
  completeOwnerProfile: (
    input: {
      gymName: string;
      address: NonNullable<OwnerRegistration['address']>;
    },
  ) => Promise<void>;
  updateAccountProfile: (input: {
    fullName?: string;
    phone?: string;
    avatarDataUrl?: string | null;
  }) => Promise<void>;
  registerManager: (input: ManagerRegistration) => Promise<void>;
  refreshCurrentUser: () => Promise<AuthUser>;
  signOut: () => Promise<void>;
};

type RestoreResult = {
  session: AuthSession | null;
  error: string | null;
};

const SessionContext = createContext<SessionContextValue | null>(null);
let restoreTask: Promise<RestoreResult> | null = null;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

function restoreSessionOnce(): Promise<RestoreResult> {
  if (!restoreTask) {
    restoreTask = (async () => {
      const savedToken = await getRefreshToken();
      if (!savedToken) return { session: null, error: null };

      try {
        const session = await refreshSession(savedToken);
        await saveRefreshToken(session.refreshToken, shouldRememberRefreshToken());
        return { session, error: null };
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          await clearRefreshToken();
          return { session: null, error: error.message };
        }
        return { session: null, error: errorMessage(error) };
      }
    })().finally(() => {
      restoreTask = null;
    });
  }
  return restoreTask;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [pendingSocialRegistration, setPendingSocialRegistration] =
    useState<SocialRegistrationProfile | null>(null);

  useEffect(() => {
    let active = true;
    restoreSessionOnce().then(({ session, error }) => {
      if (!active) return;
      setStartupError(error);
      setUser(session?.user ?? null);
      setAccessToken(session?.accessToken ?? null);
      setStatus(session ? 'signedIn' : 'signedOut');
    }).catch((error: unknown) => {
      if (!active) return;
      setStartupError(errorMessage(error));
      setStatus('signedOut');
    });

    return () => {
      active = false;
    };
  }, []);

  const acceptSession = useCallback(async (session: AuthSession, remember: boolean) => {
    await saveRefreshToken(session.refreshToken, remember);
    setPendingSocialRegistration(null);
    setStartupError(null);
    setUser(session.user);
    setAccessToken(session.accessToken);
    setStatus('signedIn');
  }, []);

  const signIn = useCallback(async (email: string, password: string, remember = true) => {
    await acceptSession(await apiLogin(email, password), remember);
  }, [acceptSession]);

  const signInWithSocialAuthorization = useCallback(async (
    provider: SocialProvider,
    authorization: { clientId: string; code: string; codeVerifier: string; redirectUri: string },
  ) => {
    const result = await apiSocialSignIn(provider, authorization);
    if ('registrationToken' in result) {
      setPendingSocialRegistration(result);
      return false;
    }
    await acceptSession(result, true);
    return true;
  }, [acceptSession]);

  const signInWithGoogleIdToken = useCallback(async (idToken: string) => {
    const result = await apiGoogleSignIn(idToken);
    if ('registrationToken' in result) {
      setPendingSocialRegistration(result);
      return false;
    }
    await acceptSession(result, true);
    return true;
  }, [acceptSession]);

  const completeSocialRegistration = useCallback(async (
    input: SocialRegistrationDetails,
  ) => {
    if (!pendingSocialRegistration) {
      throw new Error('Your social sign-in has expired. Start again with your provider.');
    }
    const session = await apiCompleteSocialRegistration({
      ...input,
      registrationToken: pendingSocialRegistration.registrationToken,
    });
    await acceptSession(session, true);
  }, [acceptSession, pendingSocialRegistration]);

  const clearPendingSocialRegistration = useCallback(() => {
    setPendingSocialRegistration(null);
  }, []);

  const registerOwner = useCallback(async (input: OwnerRegistration, remember = true) => {
    await acceptSession(await apiRegisterOwner(input), remember);
  }, [acceptSession]);

  const completeOwnerProfile = useCallback(async (
    input: {
      gymName: string;
      address: NonNullable<OwnerRegistration['address']>;
    },
  ) => {
    if (!accessToken) throw new Error('Sign in again to complete your profile.');
    setUser(await apiCompleteOwnerProfile(accessToken, input));
  }, [accessToken]);

  const updateAccountProfile = useCallback(async (
    input: {
      fullName?: string;
      phone?: string;
      avatarDataUrl?: string | null;
    },
  ) => {
    if (!accessToken) throw new Error('Sign in again to update your profile.');
    setUser(await apiUpdateAccountProfile(accessToken, input));
  }, [accessToken]);

  const registerManager = useCallback(async (input: ManagerRegistration) => {
    await acceptSession(await apiRegisterManager(input), true);
  }, [acceptSession]);

  const refreshCurrentUser = useCallback(async () => {
    if (!accessToken) throw new Error('Sign in again to check account status.');
    const currentUser = await getCurrentUser(accessToken);
    setUser(currentUser);
    return currentUser;
  }, [accessToken]);

  const signOut = useCallback(async () => {
    let logoutFailure: unknown;
    try {
      const token = await getRefreshToken();
      if (token) await apiLogout(token);
    } catch (error) {
      logoutFailure = error;
    }

    try {
      await clearRefreshToken();
    } catch (error) {
      logoutFailure = logoutFailure ?? error;
    }

    try {
      await signOutFromGoogle();
    } catch (error) {
      logoutFailure = logoutFailure ?? error;
    }

    setUser(null);
    setAccessToken(null);
    setPendingSocialRegistration(null);
    setStartupError(null);
    setStatus('signedOut');

    if (logoutFailure) throw logoutFailure;
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      accessToken,
      startupError,
      pendingSocialRegistration,
      signIn,
      signInWithSocialAuthorization,
      signInWithGoogleIdToken,
      completeSocialRegistration,
      clearPendingSocialRegistration,
      registerOwner,
      completeOwnerProfile,
      updateAccountProfile,
      registerManager,
      refreshCurrentUser,
      signOut,
    }),
    [
      status,
      user,
      accessToken,
      startupError,
      pendingSocialRegistration,
      signIn,
      signInWithSocialAuthorization,
      signInWithGoogleIdToken,
      completeSocialRegistration,
      clearPendingSocialRegistration,
      registerOwner,
      completeOwnerProfile,
      updateAccountProfile,
      registerManager,
      refreshCurrentUser,
      signOut,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used within SessionProvider.');
  return context;
}
