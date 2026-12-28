import React, { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import NetInfo from '@react-native-community/netinfo';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandMark from './src/components/BrandMark';
import ErrorBoundary from './src/components/ErrorBoundary';
import InstallCard from './src/components/InstallCard';
import LoopLoader from './src/components/LoopLoader';
import Toast from './src/components/Toast';
import { Bump, PressableScale, SlidingHighlight, useLayouts } from './src/components/motion';
import { finishBoot } from './src/lib/boot';
import { enableOfflineStart } from './src/lib/offline';
import { updateIfOutdated } from './src/lib/update';
import { useAuthStore } from './src/store/useAuthStore';
import { useGoalStore } from './src/store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows } from './src/theme/colors';
import { useIsDesktop } from './src/theme/layout';

import AccountScreen from './src/screens/AccountScreen';
import AuthScreen from './src/screens/AuthScreen';
import OverviewScreen from './src/screens/OverviewScreen';
import WeekScreen from './src/screens/WeekScreen';
import MonthScreen from './src/screens/MonthScreen';
import YearScreen from './src/screens/YearScreen';

type TabParamList = {
  Overview: undefined;
  Week: undefined;
  Month: undefined;
  Year: undefined;
  Account: undefined;
};

/** So schnell erscheint eine Änderung von einem anderen Gerät, solange die App offen ist. */
const SYNC_INTERVAL_MS = 5000;

const Tab = createBottomTabNavigator<TabParamList>();

const TAB_CONFIG: {
  name: keyof TabParamList;
  label: string;
  icon: string;
  iconActive: string;
  /** Die Seite zeigt die Installation schon selbst. */
  hidesInstall?: boolean;
}[] = [
  { name: 'Overview', label: 'Übersicht', icon: 'view-dashboard-outline', iconActive: 'view-dashboard' },
  { name: 'Week', label: 'Woche', icon: 'calendar-week-outline', iconActive: 'calendar-week' },
  { name: 'Month', label: 'Monat', icon: 'calendar-month-outline', iconActive: 'calendar-month' },
  { name: 'Year', label: 'Jahr', icon: 'calendar-text-outline', iconActive: 'calendar-text' },
  { name: 'Account', label: 'Konto', icon: 'account-circle-outline', iconActive: 'account-circle', hidesInstall: true },
];

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const isDesktop = useIsDesktop();
  const [layouts, measure] = useLayouts();
  const placement = isDesktop ? 'side' : 'bottom';

  return (
    <View
      style={
        isDesktop
          ? [tabStyles.side, { paddingTop: insets.top + 92 }]
          : [tabStyles.container, { paddingBottom: Math.max(insets.bottom, 10) }]
      }
    >
      <View style={isDesktop ? tabStyles.sideBar : tabStyles.bar}>
        <SlidingHighlight key={placement} target={layouts[`${placement}-${state.index}`]} style={tabStyles.tabActive} />
        {state.routes.map((route: any, index: number) => {
          const isFocused = state.index === index;
          const config = TAB_CONFIG[index];

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <PressableScale
              key={`${placement}-${route.key}`}
              onLayout={measure(`${placement}-${index}`)}
              onPress={onPress}
              style={isDesktop ? tabStyles.sideTab : tabStyles.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              scaleTo={0.92}
            >
              <Bump value={isFocused}>
                {config.name === 'Overview' ? (
                  <BrandMark
                    size={23}
                    color={isFocused ? Colors.brandDeepGreen : Colors.outline}
                    dotColor={isFocused ? Colors.brandGreen : Colors.outline}
                  />
                ) : (
                  <MaterialCommunityIcons
                    name={(isFocused ? config.iconActive : config.icon) as any}
                    size={23}
                    color={isFocused ? Colors.primary : Colors.outline}
                  />
                )}
              </Bump>
              <Text
                style={[tabStyles.tabLabel, isDesktop && tabStyles.sideTabLabel, isFocused && tabStyles.tabLabelActive]}
              >
                {config.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>
      {isDesktop && !TAB_CONFIG[state.index].hidesInstall ? (
        <View style={tabStyles.sideInstall}>
          <InstallCard compact />
        </View>
      ) : null}
    </View>
  );
}

function TopHeader() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const localMode = useAuthStore((state) => state.localMode);
  const syncStatus = useGoalStore((state) => state.syncStatus);
  const syncFailed = useGoalStore((state) => state.syncFailed);
  const badgeIcon = syncStatus?.cloudEnabled
    ? syncFailed
      ? 'cloud-off-outline'
      : syncStatus.pendingCount > 0
        ? 'cloud-upload-outline'
        : 'cloud-check-outline'
    : localMode
      ? 'cellphone'
      : 'cloud-off-outline';

  return (
    <View style={[headerStyles.container, { paddingTop: insets.top + 10 }]}>
      <View style={headerStyles.logo}>
        <BrandMark size={38} />
      </View>
      <View style={headerStyles.titleBlock}>
        <Text style={headerStyles.title} numberOfLines={1}>
          FocusLoop
        </Text>
        <Text style={headerStyles.subtitle} numberOfLines={1}>
          {user?.email ?? (localMode ? 'Lokal gesichert' : 'Premium Fokus')}
        </Text>
      </View>
      <View style={headerStyles.localBadge}>
        <MaterialCommunityIcons name={badgeIcon as any} size={18} color={Colors.primary} />
      </View>
    </View>
  );
}

function LoadingScreen() {
  return (
    <View style={loadingStyles.container}>
      <View style={loadingStyles.logo}>
        <LoopLoader size={112} />
      </View>
      <Text style={loadingStyles.title}>FocusLoop</Text>
    </View>
  );
}

function AppShell() {
  const isDesktop = useIsDesktop();
  const insets = useSafeAreaInsets();
  const initializeAuth = useAuthStore((state) => state.initialize);
  const authInitialized = useAuthStore((state) => state.initialized);
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const localMode = useAuthStore((state) => state.localMode);
  const setUserScope = useGoalStore((state) => state.setUserScope);
  const goalInitialized = useGoalStore((state) => state.initialized);
  const refreshTodayIfNeeded = useGoalStore((state) => state.refreshTodayIfNeeded);
  const syncQuietly = useGoalStore((state) => state.syncQuietly);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    if (!authInitialized) return;
    if (!userId && !localMode) return;
    setUserScope(localMode ? null : userId);
  }, [authInitialized, localMode, setUserScope, userId]);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshTodayIfNeeded();
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, [refreshTodayIfNeeded]);

  // Mit den anderen Geräten gleich bleiben: beim Öffnen, bei neuer Verbindung und regelmäßig
  useEffect(() => {
    if (!userId || !goalInitialized) return undefined;

    const syncWhenVisible = () => {
      if (AppState.currentState !== 'active') return;
      syncQuietly();
      updateIfOutdated();
    };
    const interval = setInterval(syncWhenVisible, SYNC_INTERVAL_MS);
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshTodayIfNeeded();
      syncQuietly();
      updateIfOutdated();
    });
    const stopNetInfo = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) syncWhenVisible();
    });

    return () => {
      clearInterval(interval);
      appState.remove();
      stopNetInfo();
    };
  }, [goalInitialized, refreshTodayIfNeeded, syncQuietly, userId]);

  const signedIn = Boolean(userId) || localMode;
  const loading = !authInitialized || (signedIn && !goalInitialized);
  const [sawLogin, setSawLogin] = useState(false);

  useEffect(() => {
    if (loading) return;
    finishBoot();
    enableOfflineStart();
  }, [loading]);

  // Nach dem Login schließt sich das Logo einmal, bevor die App erscheint
  useEffect(() => {
    if (!authInitialized) return undefined;
    if (!signedIn) {
      setSawLogin(true);
      return undefined;
    }
    const timer = setTimeout(() => setSawLogin(false), 1100);
    return () => clearTimeout(timer);
  }, [authInitialized, signedIn]);

  if (loading || (signedIn && sawLogin)) {
    return <LoadingScreen />;
  }

  if (!signedIn) {
    return <AuthScreen />;
  }

  return (
    <NavigationContainer documentTitle={{ formatter: () => 'FocusLoop' }}>
      <Animated.View entering={FadeIn.duration(280)} style={styles.app}>
        <StatusBar style="dark" />
        <TopHeader />
        <Tab.Navigator
          tabBar={(props) => <CustomTabBar {...props} />}
          screenOptions={{ headerShown: false, animation: 'shift', tabBarPosition: isDesktop ? 'left' : 'bottom' }}
        >
          <Tab.Screen name="Overview" component={OverviewScreen} />
          <Tab.Screen name="Week" component={WeekScreen} />
          <Tab.Screen name="Month" component={MonthScreen} />
          <Tab.Screen name="Year" component={YearScreen} />
          <Tab.Screen name="Account" component={AccountScreen} />
        </Tab.Navigator>
        <Toast bottom={isDesktop ? 24 : Math.max(insets.bottom, 10) + 86} />
      </Animated.View>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <AppShell />
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  app: {
    flex: 1,
    backgroundColor: Colors.warmBackground,
  },
});

const tabStyles = StyleSheet.create({
  side: {
    width: 208,
    paddingHorizontal: 14,
    backgroundColor: Colors.warmBackground,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 250, 243, 0.45)',
  },
  sideInstall: {
    marginTop: 'auto',
    paddingBottom: 18,
  },
  sideBar: {
    gap: 6,
  },
  sideTab: {
    minHeight: 50,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  sideTabLabel: {
    fontSize: FontSizes.bodyMd,
  },
  container: {
    alignItems: 'center',
    paddingHorizontal: 10,
    backgroundColor: Colors.warmBackground,
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.warmBackgroundTranslucent95,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 10,
    width: '100%',
    maxWidth: 520,
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: 'rgba(255, 250, 243, 0.7)',
    ...Shadows.soft,
  },
  tab: {
    flex: 1,
    maxWidth: 88,
    minHeight: 54,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabActive: {
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255, 250, 243, 0.72)',
  },
  tabLabel: {
    fontSize: FontSizes.navLabel,
    fontWeight: '700',
    color: Colors.outline,
    letterSpacing: 0,
  },
  tabLabelActive: {
    color: Colors.primary,
  },
});

const headerStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingBottom: 12,
    backgroundColor: Colors.warmBackgroundTranslucent90,
    // Inhalte scheinen beim Scrollen weich durch statt lesbar unter dem Kopf zu stehen
    ...(Platform.OS === 'web'
      ? ({
          backgroundColor: 'rgba(230, 215, 195, 0.78)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        } as any)
      : null),
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 250, 243, 0.45)',
  },
  logo: {
    marginRight: 11,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: Colors.brandDeep,
  },
  subtitle: {
    marginTop: 1,
    fontSize: FontSizes.labelSm,
    fontWeight: '800',
    letterSpacing: 0,
    color: Colors.onSurfaceVariant,
  },
  localBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
  },
});

const loadingStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.warmBackground,
  },
  logo: {
    marginBottom: 16,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
});
