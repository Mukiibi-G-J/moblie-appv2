import React from 'react';
import {
    View,
    Text,
} from 'react-native';


import { FONTS, COLORS, icons, SIZES } from "../constants"
import IconButton from './IconButton';
import {useTheme} from '../context/ThemeContext';

const StepperInput = ({
    containerStyle,
    value = 1,
    onAdd,
    onMinus,
}) => {
    const {colors} = useTheme();
    return (
        <View
            style={{
                flexDirection: 'row',
                height: 60,
                width: 130,
                backgroundColor: COLORS.lightGray2,
                borderRadius: SIZES.radius,
                ...containerStyle
            }}
        >
            <IconButton
                containerStyle={{
                    width: 50,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
                icon={icons.minus}
                iconStyle={{
                    height: 25,
                    width: 25,
                    tintColor: value > 1 ? colors.accent : COLORS.gray,
                }}
                onPress={onMinus}
            />

            <View
                style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'center'

                }}
            >
                <Text style={{ ...FONTS.h2, color: COLORS.gray }}>{value}</Text>
            </View>


            <IconButton
                containerStyle={{
                    width: 50,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
                icon={icons.plus}
                iconStyle={{
                    height: 25,
                    width: 25,
                    tintColor: colors.accent,
                }}
                onPress={onAdd}
            />
        </View>
    )
}

export default StepperInput