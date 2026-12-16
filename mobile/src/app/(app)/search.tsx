import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AuthError } from '@/components/auth/auth-ui';
import { AppIcon } from '@/components/ui/app-icon';
import { BrandLogo } from '@/components/ui/brand-logo';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { useSession } from '@/context/session-context';
import {
  searchOwnerGym,
  type OwnerSearchResult,
  type OwnerSearchResults,
} from '@/services/owner-api';

const emptyResults: OwnerSearchResults = { branches: [], members: [], plans: [] };

export default function SearchScreen() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  const { accessToken } = useSession();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(emptyResults);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!accessToken || trimmed.length < 2) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      searchOwnerGym(accessToken, trimmed)
        .then((result) => {
          if (active) setResults(result);
        })
        .catch((searchError: unknown) => {
          if (active) {
            setError(searchError instanceof Error ? searchError.message : 'Unable to search.');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [accessToken, query]);

  const hasResults =
    query.trim().length >= 2 &&
    results.branches.length + results.members.length + results.plans.length > 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · OWNER</Text>
        </View>
        <Text style={styles.title}>Search your gym</Text>
        <Text style={styles.subtitle}>Find branches, members, and membership plans instantly.</Text>
        <View style={styles.searchBar}>
          <AppIcon name="search" size={20} color={colors.muted} />
          <TextInput
            accessibilityLabel="Search gym data"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            onChangeText={setQuery}
            placeholder="Search by name or phone"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={query}
          />
        </View>
        <AuthError message={error} />
        {loading && query.trim().length >= 2 ? (
          <ActivityIndicator color={colors.primary} />
        ) : query.trim().length < 2 ? (
          <Text style={styles.helper}>Enter at least two characters to search.</Text>
        ) : !hasResults ? (
          <Text style={styles.helper}>No results found for “{query.trim()}”.</Text>
        ) : (
          <View style={styles.resultList}>
            <ResultSection title="Branches" items={results.branches} />
            <ResultSection title="Members" items={results.members} />
            <ResultSection title="Plans" items={results.plans} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ResultSection({ title, items }: { title: string; items: OwnerSearchResult[] }) {
  if (items.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>
        {items.map((item, index) => (
          <View key={item.id} style={[styles.resultRow, index > 0 && styles.resultDivider]}>
            <View style={styles.resultIcon}>
              <AppIcon name="search" size={16} color={colors.primary} />
            </View>
            <View style={styles.resultCopy}>
              <Text style={styles.resultName}>{item.name}</Text>
              <Text style={styles.resultSubtitle}>{item.subtitle}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = createThemedStyles({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  content: { alignSelf: 'center', gap: 14, maxWidth: 720, paddingBottom: 36, paddingHorizontal: 20, paddingTop: 24, width: '100%' },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.text, fontSize: 27, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  searchBar: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.primary, borderRadius: 14, borderWidth: 1, flexDirection: 'row', gap: 10, minHeight: 52, paddingHorizontal: 16 },
  searchInput: { color: colors.text, flex: 1, fontSize: 15, paddingVertical: 12 },
  helper: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 14, borderWidth: 1, color: colors.muted, lineHeight: 20, padding: 16 },
  resultList: { gap: 18 },
  section: { gap: 8 },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  sectionCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  resultRow: { alignItems: 'center', flexDirection: 'row', gap: 11, minHeight: 68, paddingHorizontal: 14 },
  resultDivider: { borderTopColor: colors.border, borderTopWidth: 1 },
  resultIcon: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: 10, height: 34, justifyContent: 'center', width: 34 },
  resultCopy: { flex: 1, gap: 3 },
  resultName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  resultSubtitle: { color: colors.muted, fontSize: 11 },
});
