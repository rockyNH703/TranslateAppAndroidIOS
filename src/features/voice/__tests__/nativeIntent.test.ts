import { redirectSystemPath } from '@/app/+native-intent';

describe('redirectSystemPath (links from outside the app)', () => {
  it.each([
    ['translate://voice?listen=1', 'translate://voice'],
    ['translate:///voice?listen=1#x', 'translate:///voice'],
    ['/voice?%6Cisten=1', '/voice'],
    ['/voice#?listen=1', '/voice'],
    ['/translation/abc', '/translation/abc'],
    ['?listen=1', '/'],
    ['', '/'],
  ])('opens %s as %s, never with its query', (path, expected) => {
    expect(redirectSystemPath({ path, initial: true })).toBe(expected);
    expect(redirectSystemPath({ path, initial: false })).toBe(expected);
  });

  it('falls back to home for a value that is not a string', () => {
    expect(redirectSystemPath({ path: undefined as unknown as string, initial: true })).toBe('/');
  });
});
