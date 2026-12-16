import {
  Tabs,
  TabList,
  TabSlot,
  TabTrigger,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Animated,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import type { ComponentProps } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/theme-context';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { createThemedStyles, GymPilotColors as colors } from '@/constants/gympilot';
import { MaxContentWidth, Spacing } from '@/constants/theme';

const TAB_NAMES = ['home', 'branches', 'members', 'plans', 'profile'] as const;

export default function AppTabs() {
  const { theme: appTheme } = useAppTheme();
  void appTheme;
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/home" asChild>
            <TabButton icon="home">Home</TabButton>
          </TabTrigger>
          <TabTrigger name="branches" href="/branches" asChild>
            <TabButton icon="building">Branches</TabButton>
          </TabTrigger>
          <TabTrigger name="members" href="/members" asChild>
            <TabButton icon="user">Members</TabButton>
          </TabTrigger>
          <TabTrigger name="plans" href="/plans" asChild>
            <TabButton icon="lock">Plans</TabButton>
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton icon="user">Profile</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & {
  icon: AppIconName;
  children: string;
};

function TabButton({ children, icon, isFocused, ...props }: TabButtonProps) {
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}>
      <AppIcon
        name={icon}
        size={19}
        color={isFocused ? colors.surface : colors.muted}
      />
      <Animated.Text style={[styles.tabLabel, isFocused && styles.tabLabelSelected]}>
        {children}
      </Animated.Text>
    </Pressable>
  );
}

function CustomTabList(props: TabListProps) {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [translateX] = useState(() => new Animated.Value(0));
  const [scaleX] = useState(() => new Animated.Value(1));
  const tabWidth =
    (Math.min(width - Spacing.four, MaxContentWidth) - Spacing.two * 2) /
    TAB_NAMES.length;
  const selectedIndex = Math.max(
    0,
    TAB_NAMES.findIndex((name) => pathname === `/${name}`),
  );

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateX, {
        toValue: selectedIndex * tabWidth,
        damping: 16,
        stiffness: 180,
        mass: 0.7,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(scaleX, {
          toValue: 1.16,
          duration: 110,
          useNativeDriver: true,
        }),
        Animated.spring(scaleX, {
          toValue: 1,
          damping: 12,
          stiffness: 220,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [scaleX, selectedIndex, tabWidth, translateX]);

  return (
    <View
      {...props}
      style={[
        styles.tabList,
        { paddingBottom: Math.max(insets.bottom, Spacing.two) },
      ]}>
      <View style={styles.tabSurface}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.blob,
            {
              width: tabWidth,
              transform: [{ translateX }, { scaleX }],
            },
          ]}
        />
        {props.children}
      </View>
    </View>
  );
}

const styles = createThemedStyles({
  tabList: {
    alignItems: 'center',
    bottom: 0,
    left: 0,
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.two,
    position: 'absolute',
    right: 0,
  },
  tabSurface: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: 'row',
    maxWidth: MaxContentWidth,
    overflow: 'hidden',
    padding: 5,
    width: '100%',
  },
  blob: {
    backgroundColor: colors.primary,
    borderRadius: 24,
    bottom: 5,
    left: 5,
    position: 'absolute',
    top: 5,
  },
  tabButton: {
    alignItems: 'center',
    flex: 1,
    gap: 3,
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 4,
  },
  tabLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  tabLabelSelected: {
    color: colors.surface,
  },
  pressed: {
    opacity: 0.72,
  },
});
