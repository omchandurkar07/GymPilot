import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AuthError } from '@/components/auth/auth-ui';
import { AppIcon } from '@/components/ui/app-icon';
import { BrandLogo } from '@/components/ui/brand-logo';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import {
  decideManagerRequest,
  listManagerRequests,
  type ManagerAccessRequest,
} from '@/services/owner-api';

export default function ManagerRequestsScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken } = useSession();
  const [requests, setRequests] = useState<ManagerAccessRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [workingRequestId, setWorkingRequestId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!accessToken) return undefined;

    listManagerRequests(accessToken)
      .then((result) => {
        if (active) setRequests(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load manager requests.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  async function decide(request: ManagerAccessRequest, decision: 'approve' | 'reject') {
    if (!accessToken) {
      setError('Sign in again to review manager requests.');
      return;
    }
    setError(null);
    setMessage(null);
    setWorkingRequestId(request.id);
    try {
      await decideManagerRequest(accessToken, request.id, decision);
      setRequests((current) => current.filter((item) => item.id !== request.id));
      setMessage(`${request.fullName}'s request was ${decision === 'approve' ? 'approved' : 'rejected'}.`);
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : 'Unable to update this request.');
    } finally {
      setWorkingRequestId(null);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · OWNER</Text>
        </View>
        <Text style={styles.title}>Manager requests</Text>
        <Text style={styles.subtitle}>Approve only managers who should access the requested branch.</Text>
        <AuthError message={error} />
        {message && <Text style={styles.successMessage}>{message}</Text>}
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : requests.length === 0 ? (
          <Text style={styles.emptyState}>There are no pending manager requests.</Text>
        ) : (
          <View style={styles.requestList}>
            {requests.map((request) => {
              const isWorking = workingRequestId === request.id;
              return (
                <View key={request.id} style={styles.requestCard}>
                  <View style={styles.requestHeader}>
                    <View style={styles.userBadge}>
                      <AppIcon name="user" size={18} color={colors.primary} />
                    </View>
                    <View style={styles.requestMeta}>
                      <Text style={styles.managerName}>{request.fullName}</Text>
                      <Text style={styles.detail}>{request.email}</Text>
                    </View>
                  </View>
                  <Text style={styles.detail}>{request.phone}</Text>
                  <Text style={styles.branch}>Requested branch · {request.branchName}</Text>
                  <View style={styles.actions}>
                    <DecisionButton
                      disabled={workingRequestId !== null}
                      label={isWorking ? 'Please wait...' : 'Reject'}
                      onPress={() => decide(request, 'reject')}
                      secondary
                    />
                    <DecisionButton
                      disabled={workingRequestId !== null}
                      label={isWorking ? 'Please wait...' : 'Approve'}
                      onPress={() => decide(request, 'approve')}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DecisionButton({
  label,
  onPress,
  secondary = false,
  disabled,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondaryButton,
        disabled && styles.buttonDisabled,
      ]}>
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{label}</Text>
    </Pressable>
  );
}

const styles = createThemedStyles({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    gap: 12,
    maxWidth: 720,
    paddingBottom: 36,
    paddingHorizontal: 20,
    paddingTop: 24,
    width: '100%',
  },
  brandRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  title: {
    color: colors.text,
    fontSize: 27,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  requestList: {
    gap: 12,
    marginTop: 6,
  },
  requestCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    gap: 7,
    padding: 16,
  },
  requestHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 2,
  },
  userBadge: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  requestMeta: {
    flex: 1,
    gap: 2,
  },
  managerName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  detail: {
    color: colors.muted,
    fontSize: 12,
  },
  branch: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 12,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryButtonText: {
    color: colors.text,
  },
  emptyState: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    color: colors.muted,
    lineHeight: 20,
    padding: 16,
  },
  successMessage: {
    backgroundColor: colors.successSoft,
    borderRadius: 10,
    color: colors.success,
    fontSize: 13,
    padding: 12,
  },
});
