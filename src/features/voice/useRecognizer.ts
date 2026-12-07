import { useEffect } from 'react';

import { useServiceMode } from '@/services/api/translationService';
import { useSettings } from '@/store/settings';

import { useGatewaySpeechRecognizer } from './useGatewaySpeechRecognizer';
import { useSpeechRecognizer, type UseSpeechRecognizerOptions } from './useSpeechRecognizer';

/**
 * The speech recognizer to use: the gateway's realtime recognizer when the gateway is configured ('http') and the
 * person has not asked to keep speech on this phone (settings.onDeviceSpeech); the device recognizer otherwise
 * (always in demo mode). Both hooks run every render so the hook order never changes; they are idle until started.
 */
export function useRecognizer(options: UseSpeechRecognizerOptions): ReturnType<typeof useSpeechRecognizer> {
  const mode = useServiceMode();
  const onDeviceSpeech = useSettings((state) => state.onDeviceSpeech);
  const device = useSpeechRecognizer(options);
  const gateway = useGatewaySpeechRecognizer(options);
  const viaGateway = mode === 'http' && !onDeviceSpeech;

  // If the setting flips mid-session, the recognizer no longer chosen must not keep the microphone.
  const resetDevice = device.reset;
  const resetGateway = gateway.reset;
  useEffect(() => {
    if (viaGateway) resetDevice();
    else resetGateway();
  }, [viaGateway, resetDevice, resetGateway]);

  return viaGateway ? gateway : device;
}
