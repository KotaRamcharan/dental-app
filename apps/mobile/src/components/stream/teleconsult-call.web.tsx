import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

export function CallScreen() {
  return (
    <View
      className="flex-1 items-center justify-center px-[40px]"
      style={{ backgroundColor: '#0B2E4E' }}
    >
      <Text className="text-center text-[16px]" style={{ color: '#C6E2F5', lineHeight: 22 }}>
        Video consultations require the iOS or Android native build.
      </Text>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
        className="mt-[20px]"
      >
        <Text className="text-[15px] font-semibold" style={{ color: '#7FD3EE' }}>
          Go back
        </Text>
      </Pressable>
    </View>
  );
}
