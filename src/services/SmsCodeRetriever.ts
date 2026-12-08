/**
 * Android only: reads the verification code from the SMS automatically, with the
 * Google SMS Retriever API (native module `SmsRetriever`). The SMS must end with
 * this app's 11-character hash, which the backend appends (SMS_RETRIEVER_APP_HASH).
 *
 * Call armSmsCodeRetriever() just BEFORE the request that sends the SMS: the
 * retriever only sees messages that arrive after it starts. The code screen then
 * calls subscribeToSmsCode(); a code that arrived before it mounted is still delivered.
 */
import {DeviceEventEmitter, NativeModules, Platform} from 'react-native';

type NativeSmsRetriever = {
  start(): Promise<boolean>;
  stop(): void;
  getAppHash(): Promise<string | null>;
};

const native: NativeSmsRetriever | undefined =
  Platform.OS === 'android' ? NativeModules.SmsRetriever : undefined;

/** Codes are kept this long, matching the server's 5-minute OTP expiry. */
const CODE_TTL_MS = 5 * 60 * 1000;

type Listener = (message: string) => void;

let pending: {message: string; at: number} | null = null;
const listeners = new Set<Listener>();
let subscribed = false;

function ensureNativeSubscription(): void {
  if (subscribed || !native) {
    return;
  }
  subscribed = true;
  DeviceEventEmitter.addListener('SmsRetrieverMessage', (message: string) => {
    pending = {message, at: Date.now()};
    listeners.forEach(listener => listener(message));
  });
}

export async function armSmsCodeRetriever(): Promise<void> {
  if (!native) {
    return;
  }
  ensureNativeSubscription();
  pending = null;
  try {
    await native.start();
  } catch (error) {
    // No Google Play services (or it failed): the user types the code instead.
    console.warn('[sms-retriever] not available:', error);
  }
}

/** Pulls a code of `length` digits out of an SMS body. */
export function extractCode(message: string, length: number): string | null {
  const pattern = new RegExp('(?:^|[^0-9])([0-9]{' + length + '})(?![0-9])');
  const match = message.match(pattern);
  return match ? match[1] : null;
}

export function subscribeToSmsCode(
  length: number,
  onCode: (code: string) => void,
): () => void {
  if (!native) {
    return () => {};
  }
  ensureNativeSubscription();
  const listener: Listener = message => {
    const code = extractCode(message, length);
    if (code) {
      pending = null;
      onCode(code);
    }
  };
  listeners.add(listener);
  if (pending && Date.now() - pending.at < CODE_TTL_MS) {
    listener(pending.message);
  }
  return () => {
    listeners.delete(listener);
  };
}

/** For setup: the hash the server must append for the build that is running. */
export async function getSmsAppHash(): Promise<string | null> {
  return native ? native.getAppHash() : null;
}
