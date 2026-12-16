import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthError } from '@/components/auth/auth-ui';
import { BrandLogo } from '@/components/ui/brand-logo';
import { useAppTheme } from '@/context/theme-context';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import type { OwnerBranch } from '@/services/owner-api';

export function OperationsShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <BrandLogo variant="mark" size={24} />
          <Text style={styles.eyebrow}>GYMPILOT · OPERATIONS</Text>
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function OperationsBranchPicker({
  branches,
  value,
  onChange,
}: {
  branches: OwnerBranch[];
  value: string;
  onChange: (branchId: string) => void;
}) {
  if (branches.length < 2) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.label}>Branch</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: !value }}
          onPress={() => onChange('')}
          style={[styles.chip, !value && styles.chipSelected]}>
          <Text style={[styles.chipText, !value && styles.chipTextSelected]}>All branches</Text>
        </Pressable>
        {branches.map((branch) => (
          <Pressable
            key={branch.id}
            accessibilityRole="button"
            accessibilityState={{ selected: value === branch.id }}
            onPress={() => onChange(branch.id)}
            style={[styles.chip, value === branch.id && styles.chipSelected]}>
            <Text style={[styles.chipText, value === branch.id && styles.chipTextSelected]}>
              {branch.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function OperationsField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'numeric' | 'phone-pad';
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline]}
      />
    </View>
  );
}

export function OperationsButton({
  label,
  onPress,
  disabled = false,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        disabled && styles.disabledButton,
        pressed && !disabled && styles.pressed,
      ]}>
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{label}</Text>
    </Pressable>
  );
}

export function OperationsCard({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {detail ? <Text style={styles.cardDetail}>{detail}</Text> : null}
      {children}
    </View>
  );
}

export function OperationsError({ message }: { message: string | null }) {
  return <AuthError message={message} />;
}

const styles = createThemedStyles({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  content: {
    alignSelf: 'center',
    gap: 12,
    maxWidth: 720,
    paddingBottom: 132,
    paddingHorizontal: 20,
    paddingTop: 24,
    width: '100%',
  },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  title: { color: colors.text, fontSize: 27, fontWeight: '700' },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  section: { gap: 8 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  chipTextSelected: { color: colors.primary },
  field: { gap: 6 },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    fontSize: 14,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 14,
  },
  secondaryButton: { backgroundColor: colors.primarySoft },
  disabledButton: { opacity: 0.55 },
  buttonText: { color: colors.surface, fontSize: 13, fontWeight: '700' },
  secondaryButtonText: { color: colors.primary },
  pressed: { opacity: 0.75 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
    padding: 14,
  },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  cardDetail: { color: colors.muted, fontSize: 12, lineHeight: 18 },
});
