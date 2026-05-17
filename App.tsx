import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useGoalStore } from './src/store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows } from './src/theme/colors';

import OverviewScreen from './src/screens/OverviewScreen';
import WeekScreen from './src/screens/WeekScreen';
import MonthScreen from './src/screens/MonthScreen';
import YearScreen from './src/screens/YearScreen';

type TabParamList = {
  Overview: undefined;
  Week: undefined;
  Month: undefined;
  Year: undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();

const TAB_CONFIG: {
  name: keyof TabParamList;
  label: string;
  icon: string;
  iconActive: string;
}[] = [
  { name: 'Overview', label: 'Übersicht', icon: 'view-dashboard-outline', iconActive: 'view-dashboard' },
  { name: 'Week', label: 'Woche', icon: 'calendar-week-outline', iconActive: 'calendar-week' },
  { name: 'Month', label: 'Monat', icon: 'calendar-month-outline', iconActive: 'calendar-month' },
  { name: 'Year', label: 'Jahr', icon: 'calendar-text-outline', iconActive: 'calendar-text' },
];

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[tabStyles.container, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={tabStyles.bar}>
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
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              style={[tabStyles.tab, isFocused && tabStyles.tabActive]}
              activeOpacity={0.72}
            >
              <MaterialCommunityIcons
                name={(isFocused ? config.iconActive : config.icon) as any}
                size={23}
                color={isFocused ? Colors.primary : Colors.outline}
              />
              <Text style={[tabStyles.tabLabel, isFocused && tabStyles.tabLabelActive]}>
                {config.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function TopHeader() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[headerStyles.container, { paddingTop: insets.top + 10 }]}>
      <View style={headerStyles.logo}>
        <MaterialCommunityIcons name="spa" size={24} color={Colors.primary} />
      </View>
      <Text style={headerStyles.title}>Focus</Text>
      <View style={headerStyles.localBadge}>
        <MaterialCommunityIcons name="database-check-outline" size={17} color={Colors.primary} />
      </View>
    </View>
  );
}

function LoadingScreen() {
  return (
    <View style={loadingStyles.container}>
      <View style={loadingStyles.logoCircle}>
        <MaterialCommunityIcons name="spa" size={46} color={Colors.primary} />
      </View>
      <Text style={loadingStyles.title}>Focus</Text>
      <ActivityIndicator size="small" color={Colors.primary} style={loadingStyles.loader} />
    </View>
  );
}

function AppShell() {
  const initialize = useGoalStore((state) => state.initialize);
  const initialized = useGoalStore((state) => state.initialized);
  const refreshTodayIfNeeded = useGoalStore((state) => state.refreshTodayIfNeeded);

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshTodayIfNeeded();
    }, 60 * 1000);

    return () => clearInterval(interval);
  }, [refreshTodayIfNeeded]);

  if (!initialized) {
    return <LoadingScreen />;
  }

  return (
    <NavigationContainer>
      <View style={styles.app}>
        <StatusBar style="dark" />
        <TopHeader />
        <Tab.Navigator
          tabBar={(props) => <CustomTabBar {...props} />}
          screenOptions={{ headerShown: false }}
        >
          <Tab.Screen name="Overview" component={OverviewScreen} />
          <Tab.Screen name="Week" component={WeekScreen} />
          <Tab.Screen name="Month" component={MonthScreen} />
          <Tab.Screen name="Year" component={YearScreen} />
        </Tab.Navigator>
      </View>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
    backgroundColor: Colors.warmBackground,
  },
});

const tabStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.warmBackgroundTranslucent95,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 14,
    width: '100%',
    maxWidth: 520,
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: 'rgba(255, 250, 243, 0.7)',
    ...Shadows.soft,
  },
  tab: {
    width: 76,
    minHeight: 54,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabActive: {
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
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 250, 243, 0.45)',
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.soft,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 0,
    color: Colors.onSurface,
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
  logoCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    ...Shadows.soft,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  loader: {
    marginTop: 24,
  },
});
