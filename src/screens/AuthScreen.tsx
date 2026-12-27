import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import BrandMark from '../components/BrandMark';
import { useAuthStore } from '../store/useAuthStore';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';

type AuthMode = 'login' | 'register' | 'reset';

export default function AuthScreen() {
  const { signIn, signUp, resetPassword, continueLocal, loading, error, notice, authEnabled } = useAuthStore();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const title = useMemo(() => {
    if (mode === 'register') return 'Account erstellen';
    if (mode === 'reset') return 'Passwort zurücksetzen';
    return 'Willkommen zurück';
  }, [mode]);

  const canSubmit =
    email.trim().length > 4 &&
    (mode === 'reset' || (password.length >= 8 && (mode === 'login' || password === confirmPassword)));

  const handleSubmit = async () => {
    if (!canSubmit || loading) return;
    if (mode === 'login') await signIn(email, password);
    if (mode === 'register') await signUp(email, password);
    if (mode === 'reset') await resetPassword(email);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <BrandMark size={84} showWordmark tone="light" />
          <Text style={styles.heroText}>
            Dein täglicher Loop für Disziplin, Motivation und ruhigen Fortschritt.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>
            {mode === 'reset'
              ? 'Wir senden dir einen sicheren Link zur Wiederherstellung.'
              : 'Synchronisiere Ziele, Streaks und Historie über alle Geräte.'}
          </Text>

          {error ? (
            <View style={styles.messageError}>
              <MaterialCommunityIcons name="alert-circle-outline" size={18} color={Colors.error} />
              <Text style={styles.messageErrorText}>{error}</Text>
            </View>
          ) : null}

          {notice ? (
            <View style={styles.messageNotice}>
              <MaterialCommunityIcons name="check-circle-outline" size={18} color={Colors.primary} />
              <Text style={styles.messageNoticeText}>{notice}</Text>
            </View>
          ) : null}

          {!authEnabled ? (
            <View style={styles.setupBox}>
              <Text style={styles.setupTitle}>Cloud noch nicht verbunden</Text>
              <Text style={styles.setupText}>
                Setze EXPO_PUBLIC_SUPABASE_URL und EXPO_PUBLIC_SUPABASE_ANON_KEY im Hosting,
                um Auth und Sync zu aktivieren.
              </Text>
            </View>
          ) : null}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>E-Mail</Text>
            <View style={styles.inputWrap}>
              <MaterialCommunityIcons name="email-outline" size={20} color={Colors.outline} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="du@example.com"
                placeholderTextColor={Colors.outline}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
            </View>
          </View>

          {mode !== 'reset' ? (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Passwort</Text>
              <View style={styles.inputWrap}>
                <MaterialCommunityIcons name="lock-outline" size={20} color={Colors.outline} />
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Mindestens 8 Zeichen"
                  placeholderTextColor={Colors.outline}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                />
                <TouchableOpacity onPress={() => setShowPassword((value) => !value)}>
                  <MaterialCommunityIcons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={Colors.outline}
                  />
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {mode === 'register' ? (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Passwort bestätigen</Text>
              <View style={styles.inputWrap}>
                <MaterialCommunityIcons name="lock-check-outline" size={20} color={Colors.outline} />
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Noch einmal eingeben"
                  placeholderTextColor={Colors.outline}
                  secureTextEntry={!showPassword}
                />
              </View>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.primaryButton, (!canSubmit || loading || !authEnabled) && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={!canSubmit || loading || !authEnabled}
            activeOpacity={0.82}
          >
            {loading ? (
              <ActivityIndicator color={Colors.onPrimary} />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  {mode === 'register' ? 'Registrieren' : mode === 'reset' ? 'Link senden' : 'Einloggen'}
                </Text>
                <MaterialCommunityIcons name="arrow-right" size={18} color={Colors.onPrimary} />
              </>
            )}
          </TouchableOpacity>

          <View style={styles.links}>
            <TouchableOpacity onPress={() => setMode(mode === 'login' ? 'register' : 'login')}>
              <Text style={styles.linkText}>
                {mode === 'register' ? 'Schon ein Konto? Einloggen' : 'Neuen Account erstellen'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode(mode === 'reset' ? 'login' : 'reset')}>
              <Text style={styles.linkText}>
                {mode === 'reset' ? 'Zurück zum Login' : 'Passwort vergessen'}
              </Text>
            </TouchableOpacity>
          </View>

          {!authEnabled ? (
            <TouchableOpacity style={styles.localButton} onPress={continueLocal} activeOpacity={0.78}>
              <Text style={styles.localButtonText}>Lokal weiter testen</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.warmBackground,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: Spacing.marginMain,
    paddingVertical: 42,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  heroText: {
    marginTop: 14,
    maxWidth: 330,
    textAlign: 'center',
    color: Colors.onSurfaceVariant,
    fontSize: FontSizes.bodyMd,
    lineHeight: 23,
  },
  card: {
    borderRadius: Radii.xl,
    backgroundColor: Colors.surfaceContainerLowest,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  title: {
    fontSize: FontSizes.h2,
    fontWeight: '900',
    color: Colors.onSurface,
    letterSpacing: 0,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 22,
    fontSize: FontSizes.bodySm,
    color: Colors.onSurfaceVariant,
    lineHeight: 21,
    textAlign: 'center',
  },
  messageError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: Colors.errorContainer,
    marginBottom: 14,
  },
  messageErrorText: {
    flex: 1,
    color: Colors.onErrorContainer,
    fontSize: FontSizes.labelMd,
    fontWeight: '700',
  },
  messageNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radii.md,
    backgroundColor: Colors.primarySoft,
    marginBottom: 14,
  },
  messageNoticeText: {
    flex: 1,
    color: Colors.primary,
    fontSize: FontSizes.labelMd,
    fontWeight: '700',
  },
  setupBox: {
    padding: 14,
    borderRadius: Radii.md,
    backgroundColor: Colors.warningSoft,
    marginBottom: 16,
  },
  setupTitle: {
    fontSize: FontSizes.labelMd,
    fontWeight: '900',
    color: Colors.onSurface,
    marginBottom: 4,
  },
  setupText: {
    fontSize: FontSizes.labelSm,
    color: Colors.onSurfaceVariant,
    lineHeight: 18,
  },
  inputGroup: {
    gap: 8,
    marginBottom: 16,
  },
  label: {
    fontSize: FontSizes.labelSm,
    fontWeight: '900',
    color: Colors.onSurfaceVariant,
  },
  inputWrap: {
    height: 54,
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
  primaryButton: {
    height: 54,
    borderRadius: Radii.md,
    backgroundColor: Colors.brandDeep,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  primaryButtonText: {
    fontSize: FontSizes.bodyMd,
    fontWeight: '900',
    color: Colors.onPrimary,
  },
  links: {
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
  },
  linkText: {
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.primary,
  },
  localButton: {
    marginTop: 18,
    height: 46,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
  },
  localButtonText: {
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
  },
});
