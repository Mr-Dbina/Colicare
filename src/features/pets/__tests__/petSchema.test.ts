import { joinBreeds, splitBreeds } from '../petSchema';

describe('breeds', () => {
  it.each([
    [null, ['']],
    ['Aspin', ['Aspin']],
    ['Shih Tzu × Poodle', ['Shih Tzu', 'Poodle']],
    ['Shih Tzu / Poodle', ['Shih Tzu', 'Poodle']],
    ['Shih Tzu/Poodle/Pug', ['Shih Tzu', 'Poodle', 'Pug']],
    ['Shih Tzu x Poodle', ['Shih Tzu', 'Poodle']],
    // Not separators: an x inside a word, and a fraction.
    ['Boxer', ['Boxer']],
    ['1/2 Aspin', ['1/2 Aspin']],
    [' × ', ['']],
  ])('opens %j as %j', (saved, breeds) => {
    expect(splitBreeds(saved)).toEqual(breeds);
  });

  it('joins breeds without blanks or a trailing separator', () => {
    expect(joinBreeds([' Shih Tzu ', '', 'Poodle', '  '])).toBe('Shih Tzu × Poodle');
    expect(joinBreeds(['Aspin', ''])).toBe('Aspin');
    expect(joinBreeds([''])).toBe('');
  });
});
