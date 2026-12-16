import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Channel,
  ChannelList,
  MessageComposer,
  MessageList,
  useChannelContext,
  useChatContext,
} from 'stream-chat-expo';

import { PAGE } from '@/components/ui';
import { useMe } from '@/lib/api';
import { useClinic, useRingCall } from '@/lib/stream';

/**
 * Clinic messaging via Stream Chat.
 * Both patient conversations and the staff inbox/thread views live here so
 * headers, ring buttons, and unavailable states share one unified module.
 */

function CallButton() {
  const { channel } = useChannelContext();
  const ring = useRingCall();
  const [busy, setBusy] = useState(false);

  const onPress = async () => {
    setBusy(true);
    try {
      const memberIds = Object.keys(channel?.state.members ?? {});
      const started = await ring(memberIds);
      if (!started) Alert.alert('Nobody to call', 'There is no one else in this conversation yet.');
    } catch {
      Alert.alert('Could not start the call', 'Please try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      hitSlop={12}
      className="h-[40px] w-[40px] items-center justify-center rounded-full"
      style={{ backgroundColor: PAGE.tile, opacity: busy ? 0.5 : 1 }}
    >
      {busy ? (
        <ActivityIndicator size="small" color={PAGE.icon} />
      ) : (
        <SymbolView name="video.fill" size={19} tintColor={PAGE.icon} />
      )}
    </Pressable>
  );
}

function ChatHeader({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle: string;
  onBack?: () => void;
}) {
  const { top } = useSafeAreaInsets();

  return (
    <View
      className="flex-row items-center px-[20px] pb-[14px]"
      style={{
        paddingTop: top + 12,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: PAGE.border,
      }}
    >
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={12} className="mr-[14px]">
          <SymbolView name="chevron.left" size={19} weight="semibold" tintColor={PAGE.navy} />
        </Pressable>
      ) : null}
      <View className="flex-1">
        <Text className="text-[19px] font-bold" style={{ color: PAGE.navy }}>
          {title}
        </Text>
        <Text className="mt-[2px] text-[12.5px]" style={{ color: PAGE.sub }}>
          {subtitle}
        </Text>
      </View>
      <CallButton />
    </View>
  );
}

export function Conversation({
  channelId,
  title,
  subtitle,
  onBack,
}: {
  channelId: string;
  title: string;
  subtitle: string;
  onBack?: () => void;
}) {
  const { client } = useChatContext();
  const channel = useMemo(() => client.channel('messaging', channelId), [channelId, client]);

  return (
    <Channel channel={channel} keyboardVerticalOffset={0} topInset={0}>
      <View style={{ flex: 1, backgroundColor: PAGE.bg }}>
        <ChatHeader title={title} subtitle={subtitle} onBack={onBack} />
        <MessageList />
        <MessageComposer />
      </View>
    </Channel>
  );
}

export function ChatUnavailable({ message }: { message: string }) {
  return (
    <View className="flex-1 items-center justify-center px-[40px]" style={{ backgroundColor: PAGE.bg }}>
      <SymbolView name="message" size={34} tintColor={PAGE.sub} />
      <Text
        className="mt-[16px] text-center text-[15px]"
        style={{ color: PAGE.sub, lineHeight: 21 }}
      >
        {message}
      </Text>
    </View>
  );
}

export const goBackToInbox = () =>
  router.canGoBack() ? router.back() : router.replace('/messages');

export function MessagesScreen() {
  const { me } = useMe();
  const { ready, channelId } = useClinic();
  const isStaff = me?.role === 'staff' || me?.role === 'dentist';

  if (!ready) {
    return <ChatUnavailable message="Messaging is offline right now. Everything else still works." />;
  }
  if (isStaff) return <StaffInbox />;
  if (!channelId) {
    return <ChatUnavailable message="Finish setting up your profile and the clinic will be able to message you." />;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Conversation
        channelId={channelId}
        title="Clinic Team"
        subtitle="DentaCare · usually replies same day"
      />
    </>
  );
}

function StaffInbox() {
  const { client } = useChatContext();
  const { top } = useSafeAreaInsets();
  const userId = client.userID;

  const filters = useMemo(
    () => ({ type: 'messaging', members: { $in: [userId!] } }),
    [userId]
  );
  const sort = useMemo(() => [{ last_message_at: -1 as const }], []);
  const options = useMemo(() => ({ limit: 20, messages_limit: 30 }), []);

  return (
    <View style={{ flex: 1, backgroundColor: PAGE.bg }}>
      <StatusBar style="dark" />
      <View
        className="px-[22px] pb-[14px]"
        style={{
          paddingTop: top + 14,
          backgroundColor: '#FFFFFF',
          borderBottomWidth: 1,
          borderBottomColor: PAGE.border,
        }}
      >
        <Text className="text-[28px] font-bold tracking-[-0.5px]" style={{ color: PAGE.navy }}>
          Inbox
        </Text>
        <Text className="mt-[2px] text-[13px]" style={{ color: PAGE.sub }}>
          Patient conversations
        </Text>
      </View>

      <ChannelList
        filters={filters}
        sort={sort}
        options={options}
        onSelect={(channel) => {
          if (channel.id) router.push(`/channel/${channel.id}`);
        }}
      />
    </View>
  );
}

export function ChannelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready } = useClinic();
  const { client } = useChatContext();

  if (!ready || !id) {
    return <ChatUnavailable message="This conversation could not be opened." />;
  }

  const name = client.activeChannels[`messaging:${id}`]?.data?.name;

  return (
    <>
      <StatusBar style="dark" />
      <Conversation
        channelId={id}
        title={name ?? 'Patient'}
        subtitle="Patient conversation"
        onBack={goBackToInbox}
      />
    </>
  );
}
