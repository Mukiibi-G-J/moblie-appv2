import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {QuickIconPressable} from '../../Components';
import {COLORS, FONTS, icons} from '../../constants';
import {useTheme} from '../../context/ThemeContext';
import {useAppContext} from '../../context/Store';
import {countPendingOutbox} from '../../db/sqlite';
import {clearBiometricLogin} from '../../services/BiometricLogin';
import {safeGoBack} from '../../hooks/NavigationService';
import {
  accountDeletionErrorMessage,
  cancelCompanyDeletion,
  deleteOwnAccount,
  fetchAccountDeletionStatus,
  requestCompanyDeletion,
  type AccountDeletionStatus,
} from '../../services/accountDeletion.service';

const DANGER = '#C62828';

async function unsyncedCount(): Promise<number> {
  try {
    return await countPendingOutbox();
  } catch {
    return 0; // No local POS database on this device.
  }
}

const DeleteAccount = () => {
  const navigation = useNavigation<any>();
  const {colors} = useTheme();
  const app = useAppContext();
  const [status, setStatus] = useState<AccountDeletionStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setStatus(await fetchAccountDeletionStatus());
    } catch (e) {
      setError(accountDeletionErrorMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const signOut = async () => {
    await app?.logout();
    navigation.reset({index: 0, routes: [{name: 'SignIn'}]});
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(accountDeletionErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (
    title: string,
    message: string,
    action: () => Promise<void>,
  ) => {
    if (!password) {
      setError('Enter your password to continue.');
      return;
    }
    const waiting = await unsyncedCount();
    if (waiting > 0) {
      setError(
        `${waiting} record(s) on this device have not synced yet. Sync them first so they are not lost.`,
      );
      return;
    }
    Alert.alert(title, message, [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: () => void run(action)},
    ]);
  };

  const onDeleteAccount = () =>
    confirm(
      'Delete your account?',
      'Your login and personal details will be deleted now. This cannot be undone.',
      async () => {
        await deleteOwnAccount(password);
        await clearBiometricLogin();
        await signOut();
      },
    );

  const onDeleteCompany = () =>
    confirm(
      'Delete the whole company?',
      `Everyone will be locked out now. You can cancel for ${status?.grace_days ?? 30} days.`,
      async () => {
        await requestCompanyDeletion(password);
        setPassword('');
        await load();
      },
    );

  const onCancel = () =>
    run(async () => {
      await cancelCompanyDeletion();
      navigation.reset({index: 0, routes: [{name: 'Home'}]});
    });

  const scheduled = status?.company_deletion_scheduled_for;
  const text = {color: colors.textPrimary};
  const hint = {color: colors.textSecondary};

  const button = (label: string, onPress: () => void, color: string) => (
    <TouchableOpacity
      style={[styles.button, {backgroundColor: color}, busy && styles.disabled]}
      disabled={busy}
      onPress={onPress}
      accessibilityRole="button">
      <Text style={styles.buttonText}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView
      style={[styles.screen, {backgroundColor: colors.background}]}
      edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        {scheduled ? null : (
          <QuickIconPressable
            onPress={() => safeGoBack(navigation, 'Home')}
            accessibilityLabel="Go back">
            <Image
              source={icons.back as any}
              style={[styles.headerIcon, {tintColor: colors.textPrimary}]}
            />
          </QuickIconPressable>
        )}
        <Text style={[styles.title, text]}>Delete account</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!status && !error ? <ActivityIndicator color={COLORS.primary2} /> : null}
        {!status && error ? button('Try again', () => void load(), COLORS.primary2) : null}

        {status && scheduled ? (
          <>
            <Text style={[styles.heading, text]}>Company scheduled for deletion</Text>
            <Text style={[styles.body, hint]}>
              This company is locked. Its data is due to be deleted after{' '}
              {new Date(scheduled).toLocaleDateString()}.
              {status.can_manage_company
                ? ' Cancel now to unlock it and keep everything.'
                : ' Ask a company administrator if this is a mistake.'}
            </Text>
            {status.can_manage_company
              ? button('Cancel deletion', () => void onCancel(), COLORS.primary2)
              : null}
            <TouchableOpacity style={styles.link} onPress={() => void signOut()}>
              <Text style={[styles.body, text]}>Log out</Text>
            </TouchableOpacity>
          </>
        ) : null}

        {status && !scheduled ? (
          <>
            <Text style={[styles.body, hint]}>
              Deleting your account removes your name, email, phone number, photo, PIN
              and access. Sales and accounting records you made stay with the company,
              without your name on your user profile.
            </Text>
            <Text style={[styles.label, hint]}>Password</Text>
            <TextInput
              style={[styles.input, text, {borderColor: colors.border}]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
              accessibilityLabel="Password"
            />
            {status.is_last_manager ? (
              <Text style={[styles.body, hint]}>
                You are the only administrator, so you cannot delete just your own
                account. Make someone else an administrator first, or delete the whole
                company below.
              </Text>
            ) : (
              button('Delete my account', () => void onDeleteAccount(), DANGER)
            )}
            {status.can_manage_company ? (
              <>
                <Text style={[styles.heading, text]}>Delete the whole company</Text>
                <Text style={[styles.body, hint]}>
                  All users are locked out immediately. You can cancel for{' '}
                  {status.grace_days} days. After that the company and its data are due
                  for permanent deletion, except records the law requires us to keep.
                </Text>
                {button('Delete company', () => void onDeleteCompany(), DANGER)}
              </>
            ) : null}
          </>
        ) : null}
        {busy ? <ActivityIndicator color={COLORS.primary2} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {flex: 1},
  header: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {width: 22, height: 22},
  title: {...FONTS.h3},
  content: {padding: 20, paddingBottom: 48},
  heading: {...FONTS.h3, marginTop: 28, marginBottom: 8},
  body: {...FONTS.body4, marginBottom: 16},
  label: {...FONTS.body4, marginBottom: 6},
  input: {
    ...FONTS.body4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 16,
  },
  button: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  disabled: {opacity: 0.5},
  buttonText: {...FONTS.body4, color: COLORS.white},
  link: {paddingVertical: 12, alignItems: 'center'},
  error: {...FONTS.body4, color: DANGER, marginBottom: 16},
});

export default DeleteAccount;
