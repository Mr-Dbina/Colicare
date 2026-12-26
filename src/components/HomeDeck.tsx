import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { copy } from '@/lib/copy';
import { useLargeText } from '@/lib/useLargeText';
import { colors } from '@/theme/tokens';

const PEEKS = 2;
const PEEK_OFFSET = 19;

type DeckCardProps = {
  // 0 is the front card.
  position: number;
  canSwipe: boolean;
  onPress: () => void;
  onSwipe: (step: 1 | -1) => void;
  children: ReactNode;
};

function DeckCard({ position, canSwipe, onPress, onSwipe, children }: DeckCardProps) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const front = position === 0;

  // A card that was swiped away goes to the back, and must be in place when it returns.
  useEffect(() => {
    if (!front) x.set(0);
  }, [front, x]);

  const pan = usePanGesture({
    testID: front ? 'deck-swipe' : undefined,
    enabled: front && canSwipe,
    // Mostly vertical drags belong to the screen's scrolling.
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    onUpdate: (event) => {
      'worklet';
      x.set(event.translationX);
    },
    onDeactivate: (event) => {
      'worklet';
      const { translationX, velocityX, canceled } = event;
      if (canceled || (Math.abs(translationX) < width * 0.25 && Math.abs(velocityX) < 600)) {
        x.set(withSpring(0, { stiffness: 180, damping: 20 }));
        return;
      }
      const side = translationX < 0 ? -1 : 1;
      x.set(
        withTiming(side * width * 1.2, { duration: 180 }, () => {
          scheduleOnRN(onSwipe, side === -1 ? 1 : -1);
        }),
      );
    },
  });

  const moved = useAnimatedStyle(() => {
    const shift = front ? x.get() : 0;
    return {
      transform: [
        { translateX: shift },
        { translateY: position * PEEK_OFFSET },
        { rotate: `${(shift / width) * 8}deg` },
        { scale: 1 - position * 0.05 },
      ],
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        // The next and previous buttons reach these dogs without the hidden cards.
        importantForAccessibility={front ? 'auto' : 'no-hide-descendants'}
        style={[!front && styles.behind, { zIndex: PEEKS + 1 - position }, moved]}
      >
        <Pressable accessibilityRole="button" onPress={onPress} testID={front ? 'deck-front' : undefined}>
          {children}
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

type Props<T> = { pets: T[]; renderCard: (pet: T) => ReactNode; onOpen: (petId: string) => void };

export function HomeDeck<T extends { id: string }>({ pets, renderCard, onOpen }: Props<T>) {
  const [frontId, setFrontId] = useState<string>();
  // Large text gives the cards different heights, and a taller one behind would cover the buttons.
  const peeks = useLargeText() ? 0 : PEEKS;
  const front = Math.max(
    pets.findIndex(({ id }) => id === frontId),
    0,
  );
  const show = (step: number) => setFrontId(pets[(front + step + pets.length) % pets.length].id);
  const cards = Array.from(
    { length: Math.min(pets.length, peeks + 1) },
    (_, position) => pets[(front + position) % pets.length],
  );

  return (
    <View>
      <View style={{ paddingBottom: (cards.length - 1) * 14 + 4 }}>
        {cards.map((pet, position) => (
          <DeckCard
            key={pet.id}
            position={position}
            canSwipe={pets.length > 1}
            onPress={() => (position === 0 ? onOpen(pet.id) : show(position))}
            onSwipe={show}
          >
            {renderCard(pet)}
          </DeckCard>
        ))}
      </View>
      {pets.length > 1 && (
        <View style={styles.controls}>
          <Pressable
            accessibilityLabel={copy.home.previousDog}
            accessibilityRole="button"
            onPress={() => show(-1)}
            style={styles.step}
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
          <View
            accessible
            accessibilityLabel={copy.home.dogPosition(front + 1, pets.length)}
            accessibilityLiveRegion="polite"
            style={styles.dots}
          >
            {pets.map(({ id }, index) => (
              <View key={id} style={[styles.dot, index === front && styles.dotOn]} />
            ))}
          </View>
          <Pressable
            accessibilityLabel={copy.home.nextDog}
            accessibilityRole="button"
            onPress={() => show(1)}
            style={styles.step}
          >
            <Ionicons name="chevron-forward" size={22} color={colors.text} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  behind: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  step: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.shade,
  },
  dotOn: {
    width: 18,
    backgroundColor: colors.primary,
  },
});
