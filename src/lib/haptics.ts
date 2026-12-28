import * as Haptics from 'expo-haptics';

/** Kurzes Tippen, etwa wenn eine Wischgeste einrastet. Geräte ohne Vibration ignorieren es. */
export function tick() {
  Haptics.selectionAsync().catch(() => undefined);
}

export function success() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
