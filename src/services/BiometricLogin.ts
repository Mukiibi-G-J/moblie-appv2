import AsyncStorage from '@react-native-async-storage/async-storage';
import {Alert, Platform} from 'react-native';
import * as Keychain from 'react-native-keychain';
import Toast from 'react-native-toast-message';

/**
 * Face ID / Touch ID / fingerprint sign-in.
 *
 * The login details live in the iOS Keychain / Android Keystore and are only
 * released after a biometric check. AsyncStorage keeps just the account name,
 * so the sign-in screen can show the button without prompting.
 */

const SERVICE = 'com.zentroapp.biometric-login';
const ACCOUNT_KEY = '@zentro_biometric_login_account';
const DECLINED_KEY = '@zentro_biometric_login_declined';

export type BiometricAccount = {tenant: string; credential: string};
export type BiometricCredentials = BiometricAccount & {password: string};

export type BiometricReadResult =
  | {status: 'ok'; credentials: BiometricCredentials}
  | {status: 'cancelled'}
  | {status: 'locked'}
  /** The saved login can no longer be read and has been removed. */
  | {status: 'unavailable'};

const normalizeAccount = (account: BiometricAccount): BiometricAccount => ({
  tenant: account.tenant.trim().toLowerCase(),
  credential: account.credential.trim().toLowerCase(),
});

const sameAccount = (a: BiometricAccount, b: BiometricAccount) => {
  const x = normalizeAccount(a);
  const y = normalizeAccount(b);
  return x.tenant === y.tenant && x.credential === y.credential;
};

const accountId = (account: BiometricAccount) => {
  const {tenant, credential} = normalizeAccount(account);
  return `${tenant}|${credential}`;
};

/** "Face ID", "fingerprint"… or null when the phone has none set up. */
export async function getBiometricLabel(): Promise<string | null> {
  try {
    switch (await Keychain.getSupportedBiometryType()) {
      case Keychain.BIOMETRY_TYPE.FACE_ID:
        return 'Face ID';
      case Keychain.BIOMETRY_TYPE.TOUCH_ID:
        return 'Touch ID';
      case Keychain.BIOMETRY_TYPE.FINGERPRINT:
        return 'fingerprint';
      case Keychain.BIOMETRY_TYPE.FACE:
        return 'face unlock';
      case Keychain.BIOMETRY_TYPE.IRIS:
        return 'iris unlock';
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export async function getBiometricAccount(): Promise<BiometricAccount | null> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNT_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.tenant && parsed?.credential ? parsed : null;
  } catch {
    return null;
  }
}

export async function clearBiometricLogin(): Promise<void> {
  await AsyncStorage.removeItem(ACCOUNT_KEY);
  try {
    await Keychain.resetGenericPassword({service: SERVICE});
  } catch {
    /* nothing stored */
  }
}

async function store(credentials: BiometricCredentials, label: string) {
  await Keychain.setGenericPassword(
    credentials.credential,
    JSON.stringify(credentials),
    {
      service: SERVICE,
      accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET,
      accessible: Keychain.ACCESSIBLE.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
      storage: Keychain.STORAGE_TYPE.AES_GCM,
      authenticationPrompt: {
        title: `Turn on ${label} sign-in`,
        cancel: 'Cancel',
      },
    },
  );
}

function classifyReadError(error: any): 'cancelled' | 'locked' | 'unavailable' {
  if (Platform.OS === 'ios') {
    // errSecUserCanceled is -128; other failures (too many tries, permission
    // switched off) can be recovered, so keep the saved login.
    return String(error?.code) === '-128' ? 'cancelled' : 'locked';
  }
  // BiometricPrompt failures look like "code: 13, msg: Cancel". Anything else
  // means the key or the encrypted data is no longer usable.
  const match = /code: (\d+)/.exec(String(error?.message ?? ''));
  if (!match) {
    return 'unavailable';
  }
  // 5 = cancelled by the system, 10 = by the user, 13 = Cancel button.
  return ['5', '10', '13'].includes(match[1]) ? 'cancelled' : 'locked';
}

/** Shows the Face ID / fingerprint prompt and returns the saved login. */
export async function readBiometricLogin(
  label: string,
): Promise<BiometricReadResult> {
  try {
    const item = await Keychain.getGenericPassword({
      service: SERVICE,
      accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET,
      authenticationPrompt: {
        title: `Sign in to Zentro with ${label}`,
        cancel: 'Use password',
      },
    });
    const credentials = item ? JSON.parse(item.password) : null;
    if (credentials?.tenant && credentials.credential && credentials.password) {
      return {status: 'ok', credentials};
    }
    // iOS drops the item when the enrolled faces or fingers change.
    await clearBiometricLogin();
    return {status: 'unavailable'};
  } catch (error) {
    const status = classifyReadError(error);
    if (status === 'unavailable') {
      await clearBiometricLogin();
    }
    return {status};
  }
}

/** Saves the login behind biometrics. False if the user cancelled or it failed. */
export async function enableBiometricLogin(
  credentials: BiometricCredentials,
  label: string,
): Promise<boolean> {
  try {
    await store(credentials, label);
    if (Platform.OS === 'ios') {
      // Android asks while saving. iOS only asks on read, so read once now: it
      // shows the Face ID permission and proves the login can be used later.
      const check = await readBiometricLogin(label);
      if (check.status !== 'ok') {
        await clearBiometricLogin();
        return false;
      }
    }
    await AsyncStorage.setItem(
      ACCOUNT_KEY,
      JSON.stringify({
        tenant: credentials.tenant,
        credential: credentials.credential,
      }),
    );
    return true;
  } catch {
    await clearBiometricLogin();
    return false;
  }
}

async function readDeclined(): Promise<string[]> {
  try {
    const parsed = JSON.parse((await AsyncStorage.getItem(DECLINED_KEY)) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * After a successful password sign-in: offer biometrics once per account, or
 * refresh the saved password when this account already uses them.
 */
export async function offerBiometricLogin(
  credentials: BiometricCredentials,
): Promise<void> {
  const label = await getBiometricLabel();
  if (!label) {
    return;
  }
  const saved = await getBiometricAccount();
  if (saved && sameAccount(saved, credentials)) {
    // Android would prompt on every save; a stale password there is removed
    // when the server rejects it, and then offered again.
    if (Platform.OS === 'ios') {
      try {
        await store(credentials, label);
      } catch {
        await clearBiometricLogin();
      }
    }
    return;
  }
  const declined = await readDeclined();
  const id = accountId(credentials);
  if (declined.includes(id)) {
    return;
  }
  Alert.alert(
    `Use ${label} next time?`,
    saved
      ? `Sign in to ${credentials.credential} with ${label} instead of your password. This replaces ${saved.credential} on this phone.`
      : `Sign in with ${label} instead of your password. Anyone whose face or fingerprint is set up on this phone can use it.`,
    [
      {
        text: 'Not now',
        style: 'cancel',
        onPress: () => {
          void AsyncStorage.setItem(
            DECLINED_KEY,
            JSON.stringify([...declined, id]),
          );
        },
      },
      {
        text: 'Turn on',
        onPress: () => {
          void enableBiometricLogin(credentials, label).then(ok =>
            Toast.show(
              ok
                ? {type: 'success', text1: `Sign-in with ${label} is on`}
                : {
                    type: 'info',
                    text1: `Sign-in with ${label} is off`,
                    text2: 'You can turn it on in Settings.',
                  },
            ),
          );
        },
      },
    ],
  );
}
