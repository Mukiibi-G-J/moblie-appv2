import React, {useMemo, useState} from 'react';
import {View, Text, Pressable, StyleSheet, Image} from 'react-native';
import {COLORS, FONTS, icons, ICON_BUTTON_QUICK_PRESS} from '../../constants';
import {Customer} from '../../@types/customer';
import {formatCurrencyCompact} from '../../utils/currency';
import ChooseActionSheet, {
  type ChooseActionItem,
} from '../../Components/ChooseActionSheet';
import {useTheme} from '../../context/ThemeContext';

const isProtectedGeneralCustomer = (customer: Customer) => {
  const normalizedName = customer.name?.trim().toLowerCase();
  return normalizedName === 'general' || normalizedName === 'general customer';
};

interface CustomerListItemProps {
  customer: Customer;
  onEdit?: (customer: Customer) => void;
  onDelete?: (customer: Customer) => void;
  onBalancePress?: (customer: Customer) => void;
}

const CustomerListItem: React.FC<CustomerListItemProps> = ({
  customer,
  onEdit,
  onDelete,
  onBalancePress,
}) => {
  const {colors} = useTheme();
  const [actionsVisible, setActionsVisible] = useState(false);
  const isGeneralCustomer = isProtectedGeneralCustomer(customer);
  const initials =
    customer.name
      ?.split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'CU';
  const numericBalance = parseFloat(customer.balance || '0') || 0;
  const hasBalance = Math.abs(numericBalance) > 0;
  const formattedBalance = formatCurrencyCompact(numericBalance);

  const secondaryLine =
    customer.phone_number ||
    customer.contact ||
    customer.no ||
    customer.city ||
    'No phone number';

  const actionItems = useMemo(() => {
    const items: ChooseActionItem[] = [];
    if (onEdit && !isGeneralCustomer) {
      items.push({
        key: 'edit',
        label: 'Edit customer',
        onPress: () => onEdit(customer),
      });
    }
    if (onDelete && !isGeneralCustomer) {
      items.push({
        key: 'delete',
        label: 'Delete customer',
        destructive: true,
        onPress: () => onDelete(customer),
      });
    }
    return items;
  }, [customer, isGeneralCustomer, onDelete, onEdit]);

  return (
    <View>
      <Pressable
        {...ICON_BUTTON_QUICK_PRESS}
        style={({pressed}) => [
          styles.container,
          pressed && onEdit && !isGeneralCustomer ? {opacity: 0.8} : null,
        ]}
        onPress={onEdit && !isGeneralCustomer ? () => onEdit(customer) : undefined}>
        <View style={styles.avatar}>
          <Text style={[styles.avatarText, {color: colors.accent}]}>{initials}</Text>
        </View>

        <View style={styles.content}>
          <Text style={styles.customerName} numberOfLines={1}>
            {customer.name}
          </Text>
          <Text style={styles.secondaryText} numberOfLines={1}>
            {secondaryLine}
          </Text>
          <Pressable
            {...ICON_BUTTON_QUICK_PRESS}
            disabled={!hasBalance || !onBalancePress}
            onPress={() => onBalancePress?.(customer)}
            style={({pressed}) => [
              styles.balanceLinkWrap,
              pressed && hasBalance ? {opacity: 0.7} : null,
            ]}>
            <Text
              style={[
                styles.balanceText,
                hasBalance ? styles.balanceTextInteractive : styles.balanceTextMuted,
              ]}>
              Balance: {formattedBalance}
            </Text>
          </Pressable>
        </View>

        {(onEdit || onDelete) && (
          <Pressable
            {...ICON_BUTTON_QUICK_PRESS}
            onPress={() => setActionsVisible(true)}
            style={({pressed}) => [styles.actionButton, pressed && {opacity: 0.7}]}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
            accessibilityRole="button"
            accessibilityLabel="Choose an action">
            <Image source={icons.menu1} style={[styles.actionIcon, {tintColor: colors.accent}]} resizeMode="contain" />
          </Pressable>
        )}
      </Pressable>

      <ChooseActionSheet
        visible={actionsVisible}
        title={customer.name || 'Customer'}
        actions={actionItems}
        onClose={() => setActionsVisible(false)}
        emptyText="The General Customer cannot be edited or deleted."
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: COLORS.transparentPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: COLORS.primary3,
    fontSize: 16,
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  customerName: {
    ...FONTS.body2,
    color: COLORS.black,
    fontWeight: '700',
    fontSize: 15,
    marginBottom: 4,
  },
  secondaryText: {
    ...FONTS.body4,
    color: COLORS.gray2,
    fontSize: 13,
  },
  balanceLinkWrap: {
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  balanceText: {
    ...FONTS.body4,
    fontSize: 13,
  },
  balanceTextInteractive: {
    color: COLORS.primary2,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  balanceTextMuted: {
    color: COLORS.gray2,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.transparentPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: {
    width: 16,
    height: 16,
    tintColor: COLORS.primary3,
  },
});

export default CustomerListItem;
