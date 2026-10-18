import { describe, expect, it, vi } from 'vitest';
import {
  FAVORITES_STORAGE_KEY,
  loadFavoriteProductIds,
  saveFavoriteProductIds,
} from './favoritesStorage.js';

const WATCH_ID = '00000000-0000-4000-8000-000000000001';
const SPEAKER_ID = '00000000-0000-4000-8000-000000000002';

function silenceWarnings() {
  return vi.spyOn(console, 'warn').mockImplementation(() => {});
}

describe('favoritesStorage', () => {
  it('returns no favorites when nothing was saved', () => {
    expect(loadFavoriteProductIds()).toEqual([]);
  });

  it('returns the saved favorites without repeating a product', () => {
    saveFavoriteProductIds([WATCH_ID, SPEAKER_ID]);
    expect(loadFavoriteProductIds()).toEqual([WATCH_ID, SPEAKER_ID]);

    localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify([WATCH_ID, WATCH_ID]),
    );
    expect(loadFavoriteProductIds()).toEqual([WATCH_ID]);
  });

  it.each([
    ['broken JSON', '["'],
    ['an object instead of a list', `{"id":"${WATCH_ID}"}`],
    ['an empty id', '[""]'],
    ['a number', '[1]'],
  ])('starts with no favorites when the saved value has %s', (_, value) => {
    const warnSpy = silenceWarnings();
    localStorage.setItem(FAVORITES_STORAGE_KEY, value);

    expect(loadFavoriteProductIds()).toEqual([]);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('keeps working when localStorage is blocked', () => {
    const warnSpy = silenceWarnings();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Bloqueado', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Bloqueado', 'SecurityError');
    });

    expect(loadFavoriteProductIds()).toEqual([]);
    expect(() => saveFavoriteProductIds([WATCH_ID])).not.toThrow();
    expect(warnSpy).toHaveBeenCalledTimes(2);
  });
});
