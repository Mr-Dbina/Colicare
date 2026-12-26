import { render, screen } from '@testing-library/react-native';

import { chartPoints, WeightChart } from '../WeightChart';

const entry = (date: string, weightKg: number) => ({ date, weightKg });

describe('chartPoints', () => {
  it('spaces entries by date and puts the heaviest on top', () => {
    const [first, second, last] = chartPoints([
      entry('2026-01-01', 10),
      entry('2026-01-02', 12),
      entry('2026-01-11', 11),
    ]);
    expect((second.x - first.x) * 9).toBeCloseTo(last.x - second.x);
    expect(second.y).toBeLessThan(last.y);
    expect(last.y).toBeLessThan(first.y);
  });

  it.each([[[entry('2026-01-01', 10)]], [[entry('2026-01-01', 10), entry('2026-02-01', 10)]]])(
    'draws one entry or equal weights in the middle (%#)',
    (entries) => {
      for (const { x, y } of chartPoints(entries)) {
        expect(Number.isFinite(x)).toBe(true);
        expect(y).toBe(60);
      }
    },
  );
});

describe('WeightChart', () => {
  it('labels the range and dates, and sums it up for screen readers', async () => {
    await render(
      <WeightChart unit="kg" weights={[entry('2026-01-01', 10), entry('2026-02-01', 12.5), entry('2026-03-01', 11)]} />,
    );
    for (const text of ['12.5 kg', '10 kg', 'Jan 1, 2026', 'Mar 1, 2026']) expect(screen.getByText(text)).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Weight chart, 3 entries. From 10 kg on Jan 1, 2026 to 11 kg on Mar 1, 2026. Lowest 10 kg, highest 12.5 kg.',
      ),
    ).toBeTruthy();
  });

  it('shows one label and one date for a single entry', async () => {
    await render(<WeightChart unit="lb" weights={[entry('2026-01-01', 12.4)]} />);
    expect(screen.getAllByText('27.3 lb')).toHaveLength(1);
    expect(screen.getAllByText('Jan 1, 2026')).toHaveLength(1);
  });
});
