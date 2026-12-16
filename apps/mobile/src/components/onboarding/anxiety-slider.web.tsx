import { Pressable, Text, View } from 'react-native';

import { T } from './onboarding-layout';

export function AnxietySlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <View className="mt-[10px] flex-row justify-between" style={{ gap: 4 }}>
      {Array.from({ length: 11 }, (_, n) => {
        const active = n === Math.round(value);
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            className="h-[34px] flex-1 items-center justify-center rounded-[10px]"
            style={{
              backgroundColor: active ? T.aquaFlat : T.surface,
              borderWidth: 1,
              borderColor: active ? T.aquaFlat : T.border,
            }}
          >
            <Text
              className="text-[13px] font-semibold"
              style={{ color: active ? '#FFFFFF' : T.navy }}
            >
              {n}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
