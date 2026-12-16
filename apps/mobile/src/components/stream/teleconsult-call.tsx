import * as Sentry from '@sentry/react-native';
import {
  CallContent,
  CallingState,
  StreamCall,
  useStreamVideoClient,
  type Call,
} from '@stream-io/video-react-native-sdk';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

/**
 * PLAN.md phase 6 — the scheduled teleconsult. The call id is
 * `appointment-{id}`, derived server-side at booking (D9), so it is never
 * client-supplied and both sides land in the same room without coordinating.
 */
export function CallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const client = useStreamVideoClient();
  const [error, setError] = useState<string | null>(null);

  const call: Call | undefined = useMemo(
    () => (client && id ? client.call('default', id, { reuseInstance: true }) : undefined),
    [client, id]
  );

  useEffect(() => {
    if (!call) return;
    call.setDisconnectionTimeout(120);
    const startedAt = Date.now();
    call.join({ create: true }).then(
      () =>
        Sentry.logger.info('teleconsult joined', {
          call_type: 'default',
          join_duration_ms: Date.now() - startedAt,
        }),
      (err) => {
        Sentry.logger.error('teleconsult join failed', {
          call_type: 'default',
          reason: err instanceof Error ? err.message : 'unknown',
          duration_ms: Date.now() - startedAt,
        });
        setError('Could not join the consultation. Check your connection and try again.');
      }
    );

    return () => {
      if (call.state.callingState !== CallingState.LEFT) call.leave().catch(() => {});
    };
  }, [call]);

  if (error) {
    return (
      <View className="flex-1 items-center justify-center px-[40px]" style={{ backgroundColor: '#0B2E4E' }}>
        <Text className="text-center text-[15px]" style={{ color: '#C6E2F5', lineHeight: 21 }}>
          {error}
        </Text>
      </View>
    );
  }

  if (!call) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: '#0B2E4E' }}>
        <ActivityIndicator color="#7FD3EE" />
      </View>
    );
  }

  return (
    <StreamCall call={call}>
      <View className="flex-1" style={{ backgroundColor: '#0B2E4E' }}>
        <CallContent onHangupCallHandler={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      </View>
    </StreamCall>
  );
}
