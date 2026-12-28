import React, { useEffect, useState } from 'react';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandMark from '../components/BrandMark';
import InstallCard from '../components/InstallCard';
import { PressableScale } from '../components/motion';
import { useAuthStore } from '../store/useAuthStore';
import { useGoalStore } from '../store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';
import { DESKTOP_CONTENT_WIDTH, useIsDesktop } from '../theme/layout';
import { formatTimestamp } from '../utils/dates';

function Row({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <MaterialCommunityIcons name={icon as any} size={18} color={Colors.primary} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

export default function AccountScreen() {
  const isDesktop = useIsDesktop();
  const { user, localMode, signOut, authEnabled, updatePassword, loading, notice, error: authError } = useAuthStore();
  const { syncNow, syncStatus, syncFailed, error } = useGoalStore();
  const [newPassword, setNewPassword] = useState('');

  const [syncing, setSyncing] = useState(false);
  const spin = useSharedValue(0);
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * -360}deg` }] }));

  useEffect(() => {
    if (syncing) {
      spin.value = 0;
      spin.value = withRepeat(withTiming(1, { duration: 800, easing: Easing.linear }), -1);
    } else {
      cancelAnimation(spin);
      spin.value = withTiming(0, { duration: 200 });
    }
  }, [spin, syncing]);

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    // Kurz sichtbar lassen, sonst wirkt ein schneller Abgleich wie ein toter Knopf
    await Promise.all([syncNow(), new Promise((resolve) => setTimeout(resolve, 600))]);
    setSyncing(false);
  };

  const pendingCount = syncStatus?.pendingCount ?? 0;

  const handleUpdatePassword = async () => {
    const success = await updatePassword(newPassword);
    if (success) setNewPassword('');
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, isDesktop && styles.contentDesktop]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heroCard}>
        <BrandMark size={66} showWordmark />
        <Text style={styles.heroText}>{user?.email ?? (localMode ? 'Lokaler Modus' : 'Nicht eingeloggt')}</Text>
      </View>

      <InstallCard />

      <View style={[styles.cards, isDesktop && styles.cardsDesktop]}>
        <View style={[styles.card, isDesktop && styles.cardDesktop]}>
          <Text style={styles.cardTitle}>Cloud & Session</Text>
          <Row
            icon={syncStatus?.cloudEnabled && !syncFailed ? 'cloud-check-outline' : 'cloud-off-outline'}
            label="Abgleich zwischen Geräten"
            value={
              syncStatus?.cloudEnabled
                ? syncFailed
                  ? 'Gerade keine Verbindung'
                  : 'Läuft automatisch'
                : authEnabled
                  ? 'Offline Cache aktiv'
                  : 'Nicht konfiguriert'
            }
          />
          <Row
            icon="clock-check-outline"
            label="Letzter Sync"
            value={syncStatus?.lastSyncedAt ? formatTimestamp(syncStatus.lastSyncedAt) : 'Noch nicht synchronisiert'}
          />
          <Row
            icon="tray-arrow-up"
            label="Warteschlange"
            value={
              pendingCount === 0
                ? 'Nichts offen'
                : pendingCount === 1
                  ? '1 Änderung wird noch gesendet'
                  : `${pendingCount} Änderungen werden noch gesendet`
            }
          />
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {syncStatus?.cloudEnabled ? (
            <PressableScale style={styles.syncButton} onPress={handleSync} accessibilityRole="button">
              <Animated.View style={spinStyle}>
                <MaterialCommunityIcons name="sync" size={18} color={Colors.onPrimary} />
              </Animated.View>
              <Text style={styles.syncButtonText}>{syncing ? 'Gleicht ab …' : 'Jetzt abgleichen'}</Text>
            </PressableScale>
          ) : null}
        </View>

        <View style={[styles.card, isDesktop && styles.cardDesktop]}>
          <Text style={styles.cardTitle}>Sicherheit</Text>
          <Text style={styles.securityText}>
            {user
              ? 'Deine Ziele sind mit deinem Konto geschützt. Nur du kannst sie nach der Anmeldung sehen.'
              : 'Deine Ziele liegen nur auf diesem Gerät. Niemand sonst kann sie sehen.'}
          </Text>
          {user ? (
            <View style={styles.passwordBox}>
              <Text style={styles.rowLabel}>Passwort ändern</Text>
              <View style={styles.inputWrap}>
                <MaterialCommunityIcons name="lock-reset" size={19} color={Colors.outline} />
                <TextInput
                  style={styles.input}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Neues Passwort"
                  placeholderTextColor={Colors.outline}
                  secureTextEntry
                  autoComplete="new-password"
                />
              </View>
              {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
              {notice ? <Text style={styles.noticeText}>{notice}</Text> : null}
              <PressableScale
                style={[styles.syncButton, newPassword.length < 8 && styles.buttonDisabled]}
                onPress={handleUpdatePassword}
                disabled={newPassword.length < 8 || loading}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.onPrimary} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="shield-check-outline" size={18} color={Colors.onPrimary} />
                    <Text style={styles.syncButtonText}>Passwort speichern</Text>
                  </>
                )}
              </PressableScale>
            </View>
          ) : null}
          {user || localMode ? (
            <PressableScale style={styles.signOutButton} onPress={signOut}>
              <Text style={styles.signOutText}>
                {localMode ? 'Lokalen Modus verlassen' : 'Auf diesem Gerät abmelden'}
              </Text>
            </PressableScale>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.warmBackground,
  },
  content: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: Spacing.marginMain,
    paddingTop: 108,
    paddingBottom: 40,
    gap: Spacing.gutterCard,
  },
  contentDesktop: {
    maxWidth: DESKTOP_CONTENT_WIDTH,
    paddingHorizontal: 32,
  },
  cards: {
    gap: Spacing.gutterCard,
  },
  cardsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  cardDesktop: {
    flex: 1,
    minWidth: 0,
  },
  heroCard: {
    alignItems: 'center',
    gap: 12,
    padding: 24,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  heroText: {
    fontSize: FontSizes.bodyMd,
    color: Colors.onSurfaceVariant,
    fontWeight: '800',
  },
  card: {
    padding: 18,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    gap: 14,
    ...Shadows.soft,
  },
  cardTitle: {
    fontSize: FontSizes.bodyLg,
    fontWeight: '900',
    color: Colors.onSurface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontSize: FontSizes.labelSm,
    fontWeight: '900',
    color: Colors.onSurfaceVariant,
  },
  rowValue: {
    marginTop: 2,
    fontSize: FontSizes.bodySm,
    fontWeight: '800',
    color: Colors.onSurface,
  },
  errorText: {
    fontSize: FontSizes.labelMd,
    color: Colors.error,
    fontWeight: '800',
  },
  syncButton: {
    height: 48,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  syncButtonText: {
    fontSize: FontSizes.labelMd,
    color: Colors.onPrimary,
    fontWeight: '900',
  },
  securityText: {
    fontSize: FontSizes.bodySm,
    color: Colors.onSurfaceVariant,
    lineHeight: 21,
  },
  passwordBox: {
    gap: 10,
    paddingTop: 4,
  },
  inputWrap: {
    height: 50,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    height: '100%',
    color: Colors.onSurface,
    fontSize: FontSizes.bodyMd,
    padding: 0,
  },
  noticeText: {
    fontSize: FontSizes.labelMd,
    color: Colors.primary,
    fontWeight: '800',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  signOutButton: {
    height: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    fontSize: FontSizes.labelMd,
    color: Colors.onSurface,
    fontWeight: '900',
  },
});
