jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-toast-message', () => ({show: jest.fn()}));
jest.mock('react-native-keychain', () => ({
  BIOMETRY_TYPE: {FACE_ID: 'FaceID', TOUCH_ID: 'TouchID', FINGERPRINT: 'Fingerprint', FACE: 'Face', IRIS: 'Iris'},
  ACCESS_CONTROL: {BIOMETRY_CURRENT_SET: 'BiometryCurrentSet'},
  ACCESSIBLE: {WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: 'PasscodeThisDevice'},
  STORAGE_TYPE: {AES_GCM: 'KeystoreAESGCM'},
  getSupportedBiometryType: jest.fn(),
  setGenericPassword: jest.fn(),
  getGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {Alert, Platform} from 'react-native';
import * as Keychain from 'react-native-keychain';
import {
  enableBiometricLogin,
  getBiometricAccount,
  offerBiometricLogin,
  readBiometricLogin,
} from '../BiometricLogin';

const kc = Keychain as jest.Mocked<typeof Keychain>;
const login = {tenant: 'acme', credential: 'a@acme.test', password: 'test-pass'};
let stored: string | null;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  stored = null;
  Platform.OS = 'ios';
  kc.getSupportedBiometryType.mockResolvedValue('FaceID' as any);
  kc.setGenericPassword.mockImplementation(async (_u, p) => {
    stored = p;
    return {} as any;
  });
  kc.getGenericPassword.mockImplementation(async () =>
    stored ? ({password: stored} as any) : false,
  );
  kc.resetGenericPassword.mockImplementation(async () => {
    stored = null;
    return true;
  });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

test('saves behind biometrics and never puts the password in AsyncStorage', async () => {
  expect(await enableBiometricLogin(login, 'Face ID')).toBe(true);
  expect(kc.setGenericPassword.mock.calls[0][2]).toMatchObject({
    accessControl: 'BiometryCurrentSet',
  });
  const keys = await AsyncStorage.getAllKeys();
  const values = JSON.stringify(await AsyncStorage.multiGet(keys));
  expect(values).toContain(login.credential);
  expect(values).not.toContain(login.password);
  expect(await readBiometricLogin('Face ID')).toEqual({status: 'ok', credentials: login});
});

test('stays off when the first Face ID check is refused', async () => {
  kc.getGenericPassword.mockRejectedValue({code: '-128'});
  expect(await enableBiometricLogin(login, 'Face ID')).toBe(false);
  expect(stored).toBeNull();
  expect(await getBiometricAccount()).toBeNull();
});

test('cancelling or a lockout keeps the saved login', async () => {
  await enableBiometricLogin(login, 'Face ID');
  kc.getGenericPassword.mockRejectedValueOnce({code: '-128'});
  expect((await readBiometricLogin('Face ID')).status).toBe('cancelled');
  kc.getGenericPassword.mockRejectedValueOnce({code: '-25293'});
  expect((await readBiometricLogin('Face ID')).status).toBe('locked');
  Platform.OS = 'android';
  kc.getGenericPassword.mockRejectedValueOnce({message: 'code: 13, msg: Use password'});
  expect((await readBiometricLogin('fingerprint')).status).toBe('cancelled');
  kc.getGenericPassword.mockRejectedValueOnce({message: 'code: 7, msg: Too many attempts'});
  expect((await readBiometricLogin('fingerprint')).status).toBe('locked');
  expect(await getBiometricAccount()).not.toBeNull();
});

test('removes a login that can no longer be read', async () => {
  await enableBiometricLogin(login, 'Face ID');
  stored = null; // iOS drops the item when enrolled faces change
  expect((await readBiometricLogin('Face ID')).status).toBe('unavailable');
  expect(await getBiometricAccount()).toBeNull();
});

test('offers once per account and respects Not now', async () => {
  await offerBiometricLogin(login);
  const buttons = (Alert.alert as jest.Mock).mock.calls[0][2];
  buttons[0].onPress();
  await offerBiometricLogin({...login, credential: 'A@acme.test'});
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  await offerBiometricLogin({...login, credential: 'b@acme.test'});
  expect(Alert.alert).toHaveBeenCalledTimes(2);
});

test('password sign-in refreshes the saved password without asking', async () => {
  await enableBiometricLogin(login, 'Face ID');
  await offerBiometricLogin({...login, password: 'new-pass'});
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(JSON.parse(stored!).password).toBe('new-pass');
});

test('no offer on phones without biometrics', async () => {
  kc.getSupportedBiometryType.mockResolvedValue(null);
  await offerBiometricLogin(login);
  expect(Alert.alert).not.toHaveBeenCalled();
});
