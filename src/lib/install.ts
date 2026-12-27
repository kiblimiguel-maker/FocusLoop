export type InstallState =
  | { kind: 'none' }
  | { kind: 'prompt' }
  | { kind: 'steps'; steps: string[] };

/** Native Apps sind schon installiert. */
export function useInstall(): { state: InstallState; install: () => Promise<void> } {
  return { state: { kind: 'none' }, install: async () => {} };
}
