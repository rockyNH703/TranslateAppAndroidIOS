import * as SecureStore from 'expo-secure-store';

/**
 * Secrets live in the iOS Keychain / Android Keystore-backed storage, never in SQLite, AsyncStorage, the JS bundle
 * or EXPO_PUBLIC_* variables (those are compiled into the app and readable by anyone who unpacks it).
 */
export type SecretName = 'gateway.session';

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export async function readSecret(name: SecretName): Promise<string | null> {
  return SecureStore.getItemAsync(name, OPTIONS);
}

export async function writeSecret(name: SecretName, value: string): Promise<void> {
  await SecureStore.setItemAsync(name, value, OPTIONS);
}

export async function deleteSecret(name: SecretName): Promise<void> {
  await SecureStore.deleteItemAsync(name, OPTIONS);
}
