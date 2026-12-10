import React, {useCallback, useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import {COLORS, FONTS} from '../../constants';
import {useTheme} from '../../context/ThemeContext';
import {verifyPassword} from '../../services/auth.services';
import {
  clearBiometricLogin,
  enableBiometricLogin,
  getBiometricAccount,
  getBiometricLabel,
  type BiometricAccount,
} from '../../services/BiometricLogin';
import {getTenant} from '../../utils/tenant';

type RowRenderer = (row: {
  title: string;
  subtitle: string;
  trailing: React.ReactNode;
}) => React.ReactElement;

type Props = {
  /** Email of the signed-in user. */
  email: string;
  renderRow: RowRenderer;
};

/** Settings switch for Face ID / fingerprint sign-in. */
const BiometricLoginSetting = ({email, renderRow}: Props) => {
  const {colors} = useTheme();
  const [label, setLabel] = useState<string | null>(null);
  const [account, setAccount] = useState<BiometricAccount | null>(null);
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLabel(await getBiometricLabel());
    setAccount(await getBiometricAccount());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const closePrompt = () => {
    setAsking(false);
    setPassword('');
    setError('');
  };

  const onToggle = async (value: boolean) => {
    if (value) {
      setAsking(true);
      return;
    }
    await clearBiometricLogin();
    await refresh();
  };

  const turnOn = async () => {
    if (!password || !label) {
      setError('Enter your password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const tenant = ((await getTenant()) || '').trim().toLowerCase();
      if (!(await verifyPassword(tenant, email, password))) {
        setError('That password is not correct.');
        return;
      }
      const ok = await enableBiometricLogin(
        {tenant, credential: email, password},
        label,
      );
      if (!ok) {
        setError(`Could not turn on ${label}. Please try again.`);
        return;
      }
      closePrompt();
      Toast.show({type: 'success', text1: `Sign-in with ${label} is on`});
    } catch {
      setError('Could not check your password. Check your connection.');
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  const subtitle = account
    ? `On for ${account.credential}`
    : label
    ? 'Use it instead of typing your password'
    : 'Set up or allow Face ID or fingerprint in your phone settings first';

  return (
    <>
      {renderRow({
        title: label ? `Sign in with ${label}` : 'Face ID or fingerprint sign-in',
        subtitle,
        trailing: (
          <Switch
            value={!!account}
            disabled={!account && (!label || !email)}
            onValueChange={value => {
              void onToggle(value);
            }}
            trackColor={{false: COLORS.lightGray2, true: COLORS.primary}}
            thumbColor={COLORS.white}
            ios_backgroundColor={COLORS.lightGray2}
            accessibilityLabel={`Sign in with ${label || 'biometrics'}`}
          />
        ),
      })}
      <Modal
        visible={asking}
        transparent
        animationType="fade"
        onRequestClose={() => !busy && closePrompt()}>
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.sheet, {backgroundColor: colors.card}]}>
            <Text style={[styles.title, {color: colors.textPrimary}]}>
              Confirm your password
            </Text>
            <Text style={[styles.body, {color: colors.textSecondary}]}>
              {`${email}\nIt is kept encrypted on this phone. Anyone whose face or fingerprint is set up on this phone can sign in with it.`}
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.textPrimary,
                  borderColor: colors.border,
                  backgroundColor: colors.inputBackground,
                },
              ]}
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.placeholder}
              secureTextEntry
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
              onSubmitEditing={() => void turnOn()}
              accessibilityLabel="Password"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.action}
                onPress={closePrompt}
                disabled={busy}
                accessibilityRole="button">
                <Text style={[styles.actionText, {color: colors.textPrimary}]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.action, styles.primary]}
                onPress={() => void turnOn()}
                disabled={busy}
                accessibilityRole="button">
                {busy ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={[styles.actionText, {color: COLORS.white}]}>
                    Turn on
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {borderRadius: 16, padding: 20},
  title: {...FONTS.h3, fontSize: 17, fontWeight: '700'},
  body: {...FONTS.body5, marginTop: 6, lineHeight: 18},
  input: {
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    marginTop: 14,
    fontSize: 16,
  },
  error: {...FONTS.body5, color: COLORS.error, marginTop: 8},
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  action: {
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: 16,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {backgroundColor: COLORS.primary},
  actionText: {fontSize: 15, fontWeight: '600'},
});

export default BiometricLoginSetting;
