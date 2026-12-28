import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import AuthLoop from '../components/AuthLoop';
import { GrowBar, PopIn, PressableScale, SlidingHighlight, useLayouts } from '../components/motion';
import { tick } from '../lib/haptics';
import { useAuthStore } from '../store/useAuthStore';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';
import { useIsDesktop } from '../theme/layout';
import {
  AuthField,
  AuthMode,
  PASSWORD_MIN_LENGTH,
  domainSuggestions,
  firstProblem,
  formProgress,
  guideText,
  isValidEmail,
  nextField,
  passwordStatus,
  withDomain,
} from '../utils/authForm';

const MODES: { mode: AuthMode; label: string }[] = [
  { mode: 'login', label: 'Einloggen' },
  { mode: 'register', label: 'Registrieren' },
];

const COPY: Record<AuthMode, { title: string; subtitle: string; action: string; busy: string }> = {
  login: {
    title: 'Willkommen zurück',
    subtitle: 'Mach da weiter, wo du aufgehört hast.',
    action: 'Einloggen',
    busy: 'Wird eingeloggt',
  },
  register: {
    title: 'Konto erstellen',
    subtitle: 'Deine Ziele und Streaks auf allen Geräten.',
    action: 'Registrieren',
    busy: 'Konto wird erstellt',
  },
  reset: {
    title: 'Passwort zurücksetzen',
    subtitle: 'Wir senden dir einen Link an deine E-Mail-Adresse.',
    action: 'Link senden',
    busy: 'Link wird gesendet',
  },
};

interface FieldProps extends TextInputProps {
  label: string;
  icon: string;
  valid: boolean;
  hint?: string | null;
  /** Jede neue Nummer rüttelt am Feld. */
  shake: number;
  inputRef?: React.RefObject<TextInput | null>;
  /** Kurzer Stand oder Vorschläge rechts neben der Bezeichnung. So springt beim Tippen nichts. */
  aside?: React.ReactNode;
  trailing?: React.ReactNode;
  footer?: React.ReactNode;
}

function Field({ label, icon, valid, hint, shake, inputRef, aside, trailing, footer, onFocus, onBlur, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const glow = useSharedValue(0);
  const nudge = useSharedValue(0);

  useEffect(() => {
    glow.value = withTiming(focused ? 1 : 0, { duration: 160 });
  }, [focused, glow]);

  useEffect(() => {
    if (shake === 0) return;
    nudge.value = withSequence(...[-8, 7, -5, 3, 0].map((step) => withTiming(step, { duration: 60 })));
  }, [nudge, shake]);

  const wrapStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(glow.value, [0, 1], ['rgba(88, 97, 84, 0.14)', Colors.brandGreen]),
    backgroundColor: interpolateColor(glow.value, [0, 1], [Colors.surfaceContainerLow, Colors.surfaceBright]),
    transform: [{ translateX: nudge.value }],
  }));

  return (
    <View style={styles.inputGroup}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {aside}
      </View>
      <Animated.View style={[styles.inputWrap, wrapStyle, hint ? styles.inputWrapError : null]}>
        <MaterialCommunityIcons name={icon as any} size={20} color={focused ? Colors.primary : Colors.outline} />
        <TextInput
          {...input}
          ref={inputRef}
          style={styles.input}
          placeholderTextColor={Colors.outline}
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
        <PopIn shown={valid} style={styles.validMark}>
          <MaterialCommunityIcons name="check" size={13} color={Colors.onPrimary} />
        </PopIn>
        {trailing}
      </Animated.View>
      {footer}
      {hint ? <Text style={styles.hint} accessibilityLiveRegion="polite">{hint}</Text> : null}
    </View>
  );
}

function Status({ text }: { text: string | null }) {
  return text ? <Text style={styles.status}>{text}</Text> : null;
}

/** Ob die Feststelltaste an ist. Nur im Browser und nur, solange ein Passwortfeld aktiv ist. */
function useCapsLock(watching: boolean) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || !watching) return undefined;
    // Beim automatischen Ausfüllen kommen Ereignisse ohne getModifierState
    const read = (event: KeyboardEvent) => setOn(event.getModifierState?.('CapsLock') ?? false);
    window.addEventListener('keydown', read);
    window.addEventListener('keyup', read);
    return () => {
      window.removeEventListener('keydown', read);
      window.removeEventListener('keyup', read);
      setOn(false);
    };
  }, [watching]);
  return on;
}

export default function AuthScreen() {
  const { signIn, signUp, resetPassword, continueLocal, clearMessages, loading, error, notice, authEnabled } =
    useAuthStore();
  const isDesktop = useIsDesktop();
  const suggestionLimit = useWindowDimensions().width < 360 ? 1 : 2;
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [active, setActive] = useState<AuthField | null>(null);
  const [problem, setProblem] = useState<ReturnType<typeof firstProblem>>(null);
  const [shake, setShake] = useState(0);
  const [celebrate, setCelebrate] = useState(0);
  const [tabs, measureTab] = useLayouts();

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const refs = { email: emailRef, password: passwordRef, confirm: confirmRef };

  const values = { email, password, confirm };
  const copy = COPY[mode];
  const typed = active ? values[active].length : 0;
  const progress = formProgress(mode, values);
  const complete = progress === 100;
  let guide = guideText(mode, values);
  if (loading && complete) guide = 'Einen Moment …';
  else if (error) guide = 'Prüf deine Angaben noch einmal.';
  else if (complete && notice && authEnabled) guide = null;
  const capsLock = useCapsLock(active === 'password' || active === 'confirm');
  const look = active ? { x: Math.min(typed / 14, 2) - 1, y: 0.8 } : null;

  useEffect(() => {
    if (error) setShake((count) => count + 1);
  }, [error]);

  useEffect(() => {
    if (!complete) return;
    setCelebrate((count) => count + 1);
    tick();
  }, [complete]);

  const change = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    if (problem) setProblem(null);
    if (error) clearMessages();
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setConfirm('');
    setProblem(null);
    if (authEnabled) clearMessages();
  };

  const handleSubmit = async () => {
    if (loading) return;
    const nextProblem = firstProblem(mode, values);
    if (nextProblem) {
      setProblem(nextProblem);
      setShake((count) => count + 1);
      refs[nextProblem.field].current?.focus();
      return;
    }
    clearMessages();
    if (mode === 'login') await signIn(email, password);
    if (mode === 'register') await signUp(email, password);
    if (mode === 'reset') await resetPassword(email);
  };

  const pickDomain = (domain: string) => {
    change(setEmail)(withDomain(email, domain));
    if (mode !== 'reset') passwordRef.current?.focus();
  };

  const focusNext = () => {
    const field = nextField(mode, values);
    if (field) refs[field].current?.focus();
  };

  const passwordAside = (field: AuthField) => {
    if (capsLock && active === field) return <Status text="Feststelltaste ist an" />;
    return mode === 'register' ? <Status text={passwordStatus(field, values)} /> : null;
  };

  const fieldProps = (field: AuthField) => ({
    inputRef: refs[field],
    hint: problem?.field === field ? problem.hint : null,
    shake: problem?.field === field ? shake : 0,
    onFocus: () => setActive(field),
    onBlur: () => setActive((current) => (current === field ? null : current)),
  });

  const eye = (
    <Pressable
      onPress={() => setShowPassword((value) => !value)}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
    >
      <MaterialCommunityIcons
        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
        size={21}
        color={Colors.onSurfaceVariant}
      />
    </Pressable>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.content, isDesktop && styles.contentDesktop]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, isDesktop && styles.heroDesktop]}>
          <AuthLoop
            size={isDesktop ? 260 : 116}
            progress={progress}
            look={look}
            closed={(active === 'password' || active === 'confirm') && !showPassword}
            busy={loading}
            shake={shake}
            celebrate={celebrate}
            onPoke={focusNext}
          />
          <Text style={[styles.wordmark, isDesktop && styles.wordmarkDesktop]}>FocusLoop</Text>
          <Animated.View key={guide ?? 'start'} entering={FadeInDown.duration(220)}>
            <Text
              style={[styles.heroText, isDesktop && styles.heroTextDesktop, complete && !error && guide && styles.heroTextDone]}
              accessibilityLiveRegion="polite"
            >
              {guide ?? 'Kleine Ziele, jeden Tag. Schließ deinen Ring.'}
            </Text>
          </Animated.View>
        </View>

        <View style={[styles.card, isDesktop && styles.cardDesktop]}>
          {mode === 'reset' ? null : (
            <View style={styles.switch} accessibilityRole="tablist">
              <SlidingHighlight target={tabs[mode]} style={styles.switchThumb} />
              {MODES.map((item) => (
                <Pressable
                  key={item.mode}
                  onLayout={measureTab(item.mode)}
                  onPress={() => switchMode(item.mode)}
                  style={styles.switchItem}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: mode === item.mode }}
                >
                  <Text style={[styles.switchText, mode === item.mode && styles.switchTextActive]}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <Animated.View key={mode} entering={FadeInDown.duration(220)}>
            <Text style={styles.title}>{copy.title}</Text>
            <Text style={styles.subtitle}>{copy.subtitle}</Text>
          </Animated.View>

          {error ? (
            <Animated.View entering={FadeInDown.duration(200)} style={styles.messageError} accessibilityRole="alert">
              <MaterialCommunityIcons name="alert-circle-outline" size={18} color={Colors.error} />
              <Text style={styles.messageErrorText}>{error}</Text>
            </Animated.View>
          ) : null}

          {notice && authEnabled ? (
            <Animated.View entering={FadeInDown.duration(200)} style={styles.messageNotice}>
              <MaterialCommunityIcons name="check-circle-outline" size={18} color={Colors.primary} />
              <Text style={styles.messageNoticeText}>{notice}</Text>
            </Animated.View>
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

          <Field
            {...fieldProps('email')}
            label="E-Mail"
            icon="email-outline"
            value={email}
            onChangeText={change(setEmail)}
            valid={isValidEmail(email)}
            placeholder="du@example.com"
            keyboardType="email-address"
            autoComplete="email"
            returnKeyType={mode === 'reset' ? 'send' : 'next'}
            submitBehavior="submit"
            onSubmitEditing={() => (mode === 'reset' ? handleSubmit() : passwordRef.current?.focus())}
            aside={domainSuggestions(email, suggestionLimit).map((domain) => (
              <PressableScale
                key={domain}
                style={styles.suggestion}
                onPress={() => pickDomain(domain)}
                hitSlop={{ top: 10, bottom: 6, left: 3, right: 3 }}
                accessibilityRole="button"
                accessibilityLabel={`@${domain} übernehmen`}
              >
                <Text style={styles.suggestionText}>@{domain}</Text>
              </PressableScale>
            ))}
          />

          {mode !== 'reset' ? (
            <Field
              {...fieldProps('password')}
              label="Passwort"
              icon="lock-outline"
              value={password}
              onChangeText={change(setPassword)}
              valid={password.length >= PASSWORD_MIN_LENGTH}
              placeholder="Mindestens 8 Zeichen"
              secureTextEntry={!showPassword}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              returnKeyType={mode === 'register' ? 'next' : 'go'}
              submitBehavior="submit"
              onSubmitEditing={() => (mode === 'register' ? confirmRef.current?.focus() : handleSubmit())}
              aside={passwordAside('password')}
              trailing={eye}
              footer={
                mode === 'register' ? (
                  <View style={styles.meter}>
                    <GrowBar
                      percent={Math.min(password.length / PASSWORD_MIN_LENGTH, 1) * 100}
                      style={styles.meterFill}
                    />
                  </View>
                ) : null
              }
            />
          ) : null}

          {mode === 'register' ? (
            <Animated.View entering={FadeInDown.duration(240)}>
              <Field
                {...fieldProps('confirm')}
                label="Passwort bestätigen"
                icon="lock-check-outline"
                value={confirm}
                onChangeText={change(setConfirm)}
                valid={confirm.length >= PASSWORD_MIN_LENGTH && confirm === password}
                placeholder="Noch einmal eingeben"
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                returnKeyType="go"
                submitBehavior="submit"
                onSubmitEditing={handleSubmit}
                aside={passwordAside('confirm')}
              />
            </Animated.View>
          ) : null}

          {mode === 'login' ? (
            <Pressable onPress={() => switchMode('reset')} style={styles.forgot} accessibilityRole="button">
              <Text style={styles.linkText}>Passwort vergessen?</Text>
            </Pressable>
          ) : null}

          <PressableScale
            style={[styles.primaryButton, loading && styles.primaryButtonBusy]}
            onPress={handleSubmit}
            disabled={loading}
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={copy.action}
            accessibilityState={{ busy: loading }}
          >
            <GrowBar percent={progress} style={styles.primaryButtonFill} />
            <Text style={styles.primaryButtonText}>{loading ? copy.busy : copy.action}</Text>
          </PressableScale>

          {mode === 'reset' ? (
            <Pressable onPress={() => switchMode('login')} style={styles.back} accessibilityRole="button">
              <Text style={styles.linkText}>Zurück zum Einloggen</Text>
            </Pressable>
          ) : null}

          {!authEnabled ? (
            <PressableScale style={styles.localButton} onPress={continueLocal} accessibilityRole="button">
              <Text style={styles.localButtonText}>Lokal weiter testen</Text>
            </PressableScale>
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
  contentDesktop: {
    maxWidth: 1040,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 72,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 22,
  },
  heroText: {
    marginTop: 6,
    maxWidth: 330,
    textAlign: 'center',
    color: Colors.onSurfaceVariant,
    fontSize: FontSizes.bodyMd,
    lineHeight: 23,
  },
  heroTextDone: {
    color: Colors.primary,
    fontWeight: '700',
  },
  heroDesktop: {
    flex: 1,
    marginBottom: 0,
  },
  heroTextDesktop: {
    maxWidth: 460,
    fontSize: FontSizes.bodyLg,
    lineHeight: 27,
  },
  wordmark: {
    marginTop: 14,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: Colors.brandDeep,
  },
  wordmarkDesktop: {
    marginTop: 26,
    fontSize: 52,
    letterSpacing: -1.6,
  },
  cardDesktop: {
    width: 460,
  },
  switch: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceContainer,
    marginBottom: 22,
  },
  switchThumb: {
    borderRadius: Radii.pill,
    backgroundColor: Colors.brandDeepGreen,
  },
  switchItem: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchText: {
    fontSize: FontSizes.bodySm,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
  },
  switchTextActive: {
    color: Colors.onPrimary,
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
    fontSize: 26,
    fontWeight: '800',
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
    gap: 5,
    marginBottom: 16,
  },
  labelRow: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  status: {
    fontSize: FontSizes.labelSm,
    fontWeight: '700',
    color: Colors.primary,
  },
  suggestion: {
    height: 24,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: Radii.pill,
    backgroundColor: Colors.primarySoft,
  },
  suggestionText: {
    fontSize: FontSizes.labelSm,
    fontWeight: '700',
    color: Colors.primary,
  },
  label: {
    flex: 1,
    fontSize: FontSizes.labelSm,
    fontWeight: '900',
    color: Colors.onSurfaceVariant,
  },
  inputWrap: {
    height: 54,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    color: Colors.onSurface,
    fontSize: FontSizes.bodyMd,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  inputWrapError: {
    borderColor: Colors.error,
  },
  validMark: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.brandDeepGreen,
  },
  hint: {
    fontSize: FontSizes.labelMd,
    fontWeight: '700',
    color: Colors.error,
  },
  meter: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  meterFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: Colors.brandGreen,
  },
  forgot: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
    marginTop: -4,
    marginBottom: 14,
  },
  back: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 6,
  },
  primaryButtonBusy: {
    opacity: 0.75,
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
    overflow: 'hidden',
  },
  primaryButtonFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: Colors.brandDeepGreen,
  },
  primaryButtonText: {
    fontSize: FontSizes.bodyMd,
    fontWeight: '900',
    color: Colors.onPrimary,
  },
  linkText: {
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.primary,
  },
  localButton: {
    marginTop: 12,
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
