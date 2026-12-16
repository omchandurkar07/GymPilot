import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { KeyboardTypeOptions, TextInputProps } from 'react-native';
import type { ReactNode } from 'react';
import { useState } from 'react';

import { useAppTheme } from '@/context/theme-context';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { BrandLogo } from '@/components/ui/brand-logo';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';

export function AuthPage({
  children,
  surfaceBackground = false,
  wide = false,
}: {
  children: ReactNode;
  surfaceBackground?: boolean;
  wide?: boolean;
}) {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  return (
    <SafeAreaView
      style={[styles.safeArea, surfaceBackground && styles.surfaceSafeArea]}
      edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={[styles.content, wide && styles.wideContent]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function AuthBrand({
  showBack = false,
  onBack,
}: {
  showBack?: boolean;
  onBack?: () => void;
}) {
  function handleBack() {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/welcome');
    }
  }

  return (
    <View style={styles.brandRow}>
      <View style={styles.brand}>
        <BrandLogo variant="mark" size={38} />
        <Text style={styles.brandName}>GymPilot</Text>
      </View>
      {(showBack || onBack) && (
        <Pressable
          accessibilityLabel="Go back"
          accessibilityRole="button"
          onPress={handleBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <AppIcon name="chevron-left" size={20} color={colors.text} />
        </Pressable>
      )}
    </View>
  );
}

export function AuthBackHeader({
  onBack,
  showBrandMark = true,
}: {
  onBack?: () => void;
  showBrandMark?: boolean;
}) {
  function handleBack() {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/welcome');
    }
  }

  return (
    <View style={styles.topHeader}>
      <Pressable
        accessibilityLabel="Go back"
        accessibilityRole="button"
        onPress={handleBack}
        style={({ pressed }) => [styles.backIconButton, pressed && styles.pressed]}>
        <AppIcon name="chevron-left" size={22} color={colors.text} />
      </Pressable>
      {showBrandMark && <BrandLogo variant="mark" size={30} />}
    </View>
  );
}

export function AuthHeading({ title, subtitle }: { title: string; subtitle: string }) {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  return (
    <View style={styles.heading}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

export function AuthField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  autoComplete = 'off',
  secureTextEntry = false,
  autoCapitalize = 'none',
  editable = true,
  leadingIcon,
  hideLabel = false,
  variant = 'default',
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
  autoComplete?: TextInputProps['autoComplete'];
  secureTextEntry?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  editable?: boolean;
  leadingIcon?: AppIconName;
  hideLabel?: boolean;
  variant?: 'default' | 'soft';
}) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isSoft = variant === 'soft';

  return (
    <View style={[styles.field, isSoft && styles.softField]}>
      {!hideLabel && <Text style={styles.fieldLabel}>{label}</Text>}
      <View style={styles.inputWrap}>
        {leadingIcon && (
          <View pointerEvents="none" style={styles.leadingIcon}>
            <AppIcon name={leadingIcon} size={18} color={colors.muted} />
          </View>
        )}
        <TextInput
          accessibilityLabel={label}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          keyboardType={keyboardType}
          editable={editable}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={secureTextEntry && !passwordVisible}
          style={[
            styles.input,
            isSoft && styles.softInput,
            leadingIcon && styles.inputWithLeadingIcon,
            secureTextEntry && styles.secureInput,
          ]}
          value={value}
        />
        {secureTextEntry && (
          <Pressable
            accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
            accessibilityRole="button"
            onPress={() => setPasswordVisible((visible) => !visible)}
            style={styles.passwordVisibilityButton}>
            {isSoft ? (
              <AppIcon
                name={passwordVisible ? 'eye-off' : 'eye'}
                size={18}
                color={colors.muted}
              />
            ) : (
              <Text style={styles.passwordVisibilityText}>
                {passwordVisible ? 'Hide' : 'Show'}
              </Text>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function SocialIconTile({
  icon,
  iconColor,
  accessibilityLabel,
  loading = false,
  disabled = false,
  onPress,
}: {
  icon: AppIconName;
  iconColor?: string | null;
  accessibilityLabel: string;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      disabled={loading || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.socialTile,
        pressed && !loading && styles.pressed,
        (loading || disabled) && styles.disabled,
      ]}>
      {loading ? (
        <ActivityIndicator color={colors.primary} size="small" />
      ) : (
        <AppIcon name={icon} size={22} color={iconColor} />
      )}
    </Pressable>
  );
}

export function AuthButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  secondary = false,
  loadingLabel = 'Please wait...',
  leftIcon,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  secondary?: boolean;
  loadingLabel?: string;
  leftIcon?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        pressed && !loading && styles.pressed,
        (loading || disabled) && styles.disabled,
      ]}>
      {loading ? (
        <View style={styles.loadingContent}>
          <ActivityIndicator color={secondary ? colors.primary : colors.surface} />
          <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{loadingLabel}</Text>
        </View>
      ) : (
        <View style={styles.buttonContent}>
          {leftIcon}
          <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function AuthError({ message }: { message: string | null }) {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  if (!message) return null;
  return (
    <View accessibilityRole="alert" style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function AuthLink({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.linkButton}>
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const styles = createThemedStyles({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  surfaceSafeArea: {
    backgroundColor: colors.surface,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  backIconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  content: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  wideContent: {
    maxWidth: 960,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 38,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  heading: {
    gap: 7,
    marginBottom: 25,
  },
  title: {
    color: colors.text,
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  field: {
    gap: 7,
    marginBottom: 16,
  },
  softField: {
    marginBottom: 12,
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  inputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  leadingIcon: {
    position: 'absolute',
    left: 14,
    zIndex: 1,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 15,
  },
  softInput: {
    minHeight: 52,
    borderRadius: 14,
    borderColor: '#EEF0F4',
    backgroundColor: '#F3F4F6',
    fontSize: 14,
  },
  inputWithLeadingIcon: {
    paddingLeft: 42,
  },
  secureInput: {
    paddingRight: 54,
  },
  passwordVisibilityButton: {
    position: 'absolute',
    right: 10,
    minHeight: 44,
    minWidth: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  passwordVisibilityText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  socialTile: {
    width: 68,
    height: 54,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    marginTop: 6,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonText: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButtonText: {
    color: colors.text,
  },
  loadingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.65,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    lineHeight: 19,
  },
  linkButton: {
    alignSelf: 'center',
    padding: 14,
  },
  linkText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
});
