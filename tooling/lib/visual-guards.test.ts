import { describe, expect, it } from 'vitest';
import { refuseUnaskedUpdate, uncomparedPictures } from '../visual/guards.ts';
import { pagePictures } from '../visual/settings.ts';

describe('refuseUnaskedUpdate', () => {
  it.each(['all', 'new', 'changed', 'missing'])('refuses %s without the variable', (update) => {
    expect(() => refuseUnaskedUpdate(update, {})).toThrow('pnpm pictures:update');
    expect(() => refuseUnaskedUpdate(update, { UPDATE_PICTURES: '1' })).not.toThrow();
  });

  it('accepts a run that writes nothing', () => {
    expect(() => refuseUnaskedUpdate('none', {})).not.toThrow();
  });
});

describe('uncomparedPictures', () => {
  const names = pagePictures.map(({ name }) => name);

  it('names each picture that a run of all tests left out', () => {
    expect(uncomparedPictures(new Set(names), ['test'])).toEqual([]);
    expect(uncomparedPictures(new Set(names.slice(1)), ['test'])).toEqual(names.slice(0, 1));
    expect(uncomparedPictures(new Set(), ['test'])).toEqual(names);
  });

  it.each([[['test', '--project=browser']], [['test', '-g', 'home']], [['test', '--list']]])(
    'lets a part of the suite run alone: %j',
    (args) => {
      expect(uncomparedPictures(new Set(), args)).toEqual([]);
    },
  );
});
