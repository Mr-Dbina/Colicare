import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { GestureHandlerRootView, State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { setTextScale } from '@/lib/testing/textScale';

import { HomeDeck } from '../HomeDeck';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');

const onOpen = jest.fn();
const dogs = (...names: string[]) => names.map((name) => ({ id: name, name }));
const renderDeck = (names: string[]) =>
  render(<HomeDeck pets={dogs(...names)} renderCard={({ name }) => <Text>{name}</Text>} onOpen={onOpen} />, {
    wrapper: GestureHandlerRootView,
  });
const front = () => screen.getByTestId('deck-front');

beforeEach(() => onOpen.mockReset());
afterEach(() => setTextScale(1));

describe('dog deck', () => {
  it('opens the front dog', async () => {
    await renderDeck(['Papu', 'Puma']);
    expect(front()).toHaveTextContent('Papu');
    await fireEvent.press(front());
    expect(onOpen).toHaveBeenCalledWith('Papu');
  });

  it('goes to the next and previous dog without swiping, and wraps around', async () => {
    await renderDeck(['Papu', 'Puma', 'Coco', 'Max']);
    await fireEvent.press(screen.getByRole('button', { name: 'Next pet' }));
    expect(front()).toHaveTextContent('Puma');
    await fireEvent.press(screen.getByRole('button', { name: 'Previous pet' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Previous pet' }));
    expect(front()).toHaveTextContent('Max');
  });

  it('tells screen readers which dog is in front', async () => {
    await renderDeck(['Papu', 'Puma', 'Coco']);
    expect(screen.getByLabelText('Pet 1 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Next pet' }));
    expect(screen.getByLabelText('Pet 2 of 3').props.accessibilityLiveRegion).toBe('polite');
  });

  // With large text the cards differ in height, so a taller one behind would cover the buttons below.
  it('shows only the front card with 200% text', async () => {
    const hidden = { includeHiddenElements: true };
    const view = await renderDeck(['Papu', 'Puma', 'Coco']);
    expect(screen.getByText('Puma', hidden)).toBeTruthy();
    await view.unmount();
    setTextScale(2);
    await renderDeck(['Papu', 'Puma', 'Coco']);
    expect(screen.queryByText('Puma', hidden)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Next pet' }));
    expect(front()).toHaveTextContent('Puma');
  });

  it('has no controls for a single dog', async () => {
    await renderDeck(['Papu']);
    expect(screen.queryByRole('button', { name: 'Next pet' })).toBeNull();
  });

  it('still shows a dog when the last one in the list is removed', async () => {
    const { rerender } = await renderDeck(['Papu', 'Puma']);
    await fireEvent.press(screen.getByRole('button', { name: 'Next pet' }));
    await rerender(<HomeDeck pets={dogs('Papu')} renderCard={({ name }) => <Text>{name}</Text>} onOpen={onOpen} />);
    expect(front()).toHaveTextContent('Papu');
  });

  describe('swipe', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const swipe = async (translationX: number) => {
      await act(async () =>
        fireGestureHandler(getByGestureTestId('deck-swipe') as never, [
          { state: State.BEGAN, translationX: 0 } as never,
          { state: State.ACTIVE, translationX } as never,
          { state: State.END, translationX, velocityX: 0 } as never,
        ]),
      );
      await act(async () => jest.advanceTimersByTime(1000));
    };

    it('left shows the next dog, right the previous one', async () => {
      await renderDeck(['Papu', 'Puma', 'Coco']);
      await swipe(-300);
      expect(front()).toHaveTextContent('Puma');
      await swipe(300);
      expect(front()).toHaveTextContent('Papu');
    });

    it('stays on the dog after a short drag', async () => {
      await renderDeck(['Papu', 'Puma', 'Coco']);
      await swipe(-30);
      expect(front()).toHaveTextContent('Papu');
    });
  });
});
