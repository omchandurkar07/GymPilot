import { Redirect, router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { SlideInRight } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AppIcon } from '@/components/ui/app-icon';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';

const FAQS = [
  {
    question: 'How do I add a branch?',
    answer: 'Open Branches, enter the location details, and create the branch.',
  },
  {
    question: 'How do I add a member?',
    answer: 'Open Members, enter the member details, and optionally assign a plan.',
  },
  {
    question: 'Where can I view reports?',
    answer: 'Open Reports from the Dashboard quick actions to view monthly and yearly data.',
  },
];

export default function ProfileSupportScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { status, user } = useSession();

  if (status === 'signedOut' || (status === 'signedIn' && user?.role !== 'owner')) {
    return <Redirect href="/" />;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Animated.View entering={SlideInRight.duration(280)} style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Back to profile"
            accessibilityRole="button"
            onPress={() => router.back()}
            style={styles.backButton}>
            <AppIcon name="chevron-left" size={20} color={colors.text} />
          </Pressable>
          <View>
            <Text style={styles.title}>Help and support</Text>
            <Text style={styles.subtitle}>Quick answers for common GymPilot tasks.</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {FAQS.map((faq) => (
            <View key={faq.question} style={styles.faqCard}>
              <Text style={styles.question}>{faq.question}</Text>
              <Text style={styles.answer}>{faq.answer}</Text>
            </View>
          ))}
          <View style={styles.note}>
            <AppIcon name="lock" size={18} color={colors.primary} />
            <Text style={styles.noteText}>
              Your account and gym data are private to your workspace.
            </Text>
          </View>
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = createThemedStyles({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  screen: { flex: 1 },
  header: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  title: { color: colors.text, fontSize: 19, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 12, marginTop: 2 },
  content: {
    alignSelf: 'center',
    gap: 12,
    maxWidth: 720,
    paddingHorizontal: 20,
    paddingVertical: 24,
    width: '100%',
  },
  faqCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
    padding: 16,
  },
  question: { color: colors.text, fontSize: 14, fontWeight: '700' },
  answer: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  note: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 10,
    padding: 14,
  },
  noteText: { color: colors.primary, flex: 1, fontSize: 12, lineHeight: 18 },
});
