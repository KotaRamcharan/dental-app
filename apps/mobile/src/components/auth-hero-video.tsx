import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

/**
 * The sign-in screen's ambient hero loop, laid over the still image.
 *
 * The still is always there underneath, so every way this can go wrong looks
 * the same as it did before the video existed:
 *
 *  - Reduce Motion is on  -> the video is never mounted (nothing decodes).
 *  - The video fails to load or decode -> it never reports `playing`, so it
 *    never fades in; the still stays.
 *  - It is slow to start -> the still is what you see until the first frame.
 *
 * The video is square and uncropped, like the image, so `contentFit="cover"`
 * crops both identically on every screen size and the fade has no jump.
 * Regenerate it with `scripts/render-auth-hero-video.py`.
 *
 * Needs a new development build the first time (expo-video is a native module).
 */
export function AuthHeroVideo({ style }: { style: StyleProp<ViewStyle> }) {
  // null until the OS answers. Rendering nothing until then means a user who has
  // Reduce Motion on never sees a frame of motion, not even for a moment.
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setReduceMotion(on))
      .catch(() => alive && setReduceMotion(false));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  if (reduceMotion !== false) return null;
  return <PlayingHero style={style} />;
}

function PlayingHero({ style }: { style: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(require('@/assets/video/auth-hero.mp4'), (p) => {
    p.loop = true;
    p.muted = true;
    // A muted loop must never pause the patient's music.
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });

  const opacity = useRef(new Animated.Value(0)).current;
  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying) {
      Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    }
  });

  return (
    <Animated.View pointerEvents="none" style={[style, { opacity }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        allowsPictureInPicture={false}
      />
    </Animated.View>
  );
}
