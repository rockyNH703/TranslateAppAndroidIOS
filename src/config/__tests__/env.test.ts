import { parseAppConfig } from '../env';

describe('parseAppConfig', () => {
  it('defaults to auto mode with no gateway configured (demo data)', () => {
    expect(parseAppConfig({})).toEqual({ apiMode: 'auto', apiBaseUrl: null, configError: null });
  });

  it('accepts a forced mode and an https gateway URL', () => {
    expect(
      parseAppConfig({ EXPO_PUBLIC_API_MODE: 'http', EXPO_PUBLIC_API_BASE_URL: 'https://gateway.example.test' }),
    ).toEqual({ apiMode: 'http', apiBaseUrl: 'https://gateway.example.test', configError: null });
    expect(parseAppConfig({ EXPO_PUBLIC_API_MODE: 'mock' }).apiMode).toBe('mock');
  });

  it('treats an empty gateway URL as not configured', () => {
    expect(parseAppConfig({ EXPO_PUBLIC_API_BASE_URL: '' }).apiBaseUrl).toBeNull();
  });

  it('falls back to demo mode and explains why when the environment is invalid', () => {
    const config = parseAppConfig({ EXPO_PUBLIC_API_MODE: 'live' });
    expect(config.apiMode).toBe('mock');
    expect(config.configError).toContain('EXPO_PUBLIC_API_MODE');

    const badUrl = parseAppConfig({ EXPO_PUBLIC_API_BASE_URL: 'ftp://files.example.test' });
    expect(badUrl.apiMode).toBe('mock');
    expect(badUrl.configError).toContain('EXPO_PUBLIC_API_BASE_URL');
  });
});
