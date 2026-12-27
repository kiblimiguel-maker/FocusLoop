import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import BrandMark from './BrandMark';
import { finishBoot } from '../lib/boot';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';

interface ErrorBoundaryState {
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    finishBoot();
    console.error('FocusLoop render error', error.message);
  }

  reset = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }

    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <BrandMark size={76} showWordmark />
          <Text style={styles.title}>FocusLoop neu laden</Text>
          <Text style={styles.body}>
            Etwas ist beim Anzeigen der App schiefgelaufen. Deine lokal gespeicherten Daten bleiben erhalten.
          </Text>
          <TouchableOpacity style={styles.button} onPress={this.reset} activeOpacity={0.82}>
            <Text style={styles.buttonText}>Neu laden</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.warmBackground,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.marginMain,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    padding: 24,
    alignItems: 'center',
    ...Shadows.soft,
  },
  title: {
    marginTop: 18,
    fontSize: FontSizes.h3,
    fontWeight: '900',
    color: Colors.onSurface,
    textAlign: 'center',
  },
  body: {
    marginTop: 10,
    fontSize: FontSizes.bodyMd,
    lineHeight: 23,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  button: {
    marginTop: 22,
    height: 48,
    borderRadius: Radii.md,
    paddingHorizontal: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: Colors.onPrimary,
    fontSize: FontSizes.labelMd,
    fontWeight: '900',
  },
});
