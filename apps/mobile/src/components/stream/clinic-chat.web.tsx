import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { PAGE } from '@/components/ui';

export function Conversation(_props: {
  channelId: string;
  title: string;
  subtitle: string;
  onBack?: () => void;
}) {
  return (
    <ChatUnavailable message="Clinic messaging requires the iOS or Android app build." />
  );
}

export function ChatUnavailable({ message }: { message: string }) {
  return (
    <View className="flex-1 items-center justify-center px-[40px]" style={{ backgroundColor: PAGE.bg }}>
      <Text className="text-center text-[15px]" style={{ color: PAGE.sub, lineHeight: 21 }}>
        {message}
      </Text>
    </View>
  );
}

export const goBackToInbox = () =>
  router.canGoBack() ? router.back() : router.replace('/messages');

export function MessagesScreen() {
  return (
    <ChatUnavailable message="Clinic messaging is available in the iOS and Android builds." />
  );
}

export function ChannelScreen() {
  return (
    <ChatUnavailable message="Clinic messaging is available in the iOS and Android builds." />
  );
}
