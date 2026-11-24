import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  COLORS,
  FONTS,
  icons,
  ICON_BUTTON_ACTIVE_OPACITY,
} from '../../constants';
import {QuickIconPressable} from '../../Components';
import {useTheme} from '../../context/ThemeContext';
import {useAppContext} from '../../context/Store';
import {safeGoBack} from '../../hooks/NavigationService';

/**
 * iOS counterpart of SubscriptionPage.tsx. Plans, prices and payment are not offered
 * on iOS (App Review guideline 3.1.1), so this screen must not mention prices or
 * direct people to another place to pay. It only reports that access is inactive and
 * lets the user check again or log out.
 */
export default function SubscriptionPage() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {colors} = useTheme();
  const app = useAppContext();

  const accessLocked = !!route.params?.fromExpiredModal;

  const goHome = () => {
    navigation.reset({index: 0, routes: [{name: 'Home'}]});
  };

  const handleLogout = async () => {
    await app?.logout();
    navigation.reset({index: 0, routes: [{name: 'SignIn'}]});
  };

  return (
    <SafeAreaView
      style={[styles.screen, {backgroundColor: colors.background}]}
      edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        {accessLocked ? null : (
          <QuickIconPressable
            onPress={() => safeGoBack(navigation, 'Home')}
            accessibilityLabel="Go back">
            <Image
              source={icons.back as any}
              style={[styles.headerIcon, {tintColor: colors.textPrimary}]}
            />
          </QuickIconPressable>
        )}
      </View>
      <View style={styles.center}>
        <Text style={[styles.title, {color: colors.textPrimary}]}>
          {accessLocked ? 'Account not active' : 'Not available'}
        </Text>
        <Text style={[styles.body, {color: colors.textSecondary}]}>
          {accessLocked
            ? 'This company account does not currently have access to ZentroApp.'
            : 'This page is not available in the iOS app.'}
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={goHome}
          activeOpacity={ICON_BUTTON_ACTIVE_OPACITY}>
          <Text style={styles.primaryButtonText}>
            {accessLocked ? 'Check again' : 'Go to home'}
          </Text>
        </TouchableOpacity>
        {accessLocked ? (
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => void handleLogout()}
            activeOpacity={ICON_BUTTON_ACTIVE_OPACITY}>
            <Text style={[styles.secondaryText, {color: colors.textPrimary}]}>
              Log out
            </Text>
          </TouchableOpacity>
        ) : null}
        {accessLocked ? (
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('DeleteAccount')}
            activeOpacity={ICON_BUTTON_ACTIVE_OPACITY}>
            <Text style={[styles.secondaryText, {color: colors.textSecondary}]}>
              Delete account
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1},
  header: {minHeight: 52, paddingHorizontal: 16, justifyContent: 'center'},
  headerIcon: {width: 22, height: 22},
  center: {flex: 1, justifyContent: 'center', paddingHorizontal: 28},
  title: {...FONTS.h3, textAlign: 'center', marginBottom: 10},
  body: {...FONTS.body4, textAlign: 'center', marginBottom: 24},
  primaryButton: {
    backgroundColor: COLORS.primary2,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: {...FONTS.body4, color: COLORS.white},
  secondaryButton: {paddingVertical: 14, alignItems: 'center', marginTop: 8},
  secondaryText: {...FONTS.body4},
});
