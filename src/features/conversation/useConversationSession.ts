import { router } from 'expo-router';
import { useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';

import { useSpeechRecognizer } from '@/features/voice/useSpeechRecognizer';
import { haptic } from '@/platform/haptics';
import { toUserFacingError } from '@/services/api/errors';
import { getTranslationService } from '@/services/api/translationService';
import type { LanguageCode } from '@/services/api/types';
import { speak, stopSpeaking } from '@/services/speech/tts';
import { toHistoryTurns, useConversation, type PendingTurn, type Speaker } from '@/store/conversation';
import { useHistory } from '@/store/history';
import { concreteSource, useSettings } from '@/store/settings';

/** Records a finished session as one history entry, then clears it. A second call finds nothing to do. */
export function finishConversation(): void {
  const { turns, me, them, reset } = useConversation.getState();
  const first = turns.find((turn) => turn.status === 'done');
  if (first) {
    useHistory.getState().record({
      kind: 'conversation',
      source: me,
      target: them,
      sourceText: first.sourceText,
      translatedText: first.translatedText,
      isDemo: getTranslationService().mode === 'mock',
      turns: toHistoryTurns(turns, me, them),
    });
  }
  reset();
}

/** The newest finished translation of something I said: what the other person reads on their half. */
export function latestTranslationForThem(turns: readonly PendingTurn[]): string | null {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn && turn.speaker === 'me' && turn.status === 'done') return turn.translatedText;
  }
  return null;
}

/**
 * Face-to-face session on one phone: whoever taps their microphone is heard in their language, each final phrase
 * becomes a turn, and its translation goes to the other person (read aloud when Auto is on).
 */
export function useConversationSession() {
  const source = useSettings((state) => state.source);
  const myLanguages = useSettings((state) => state.myLanguages);
  const them = useSettings((state) => state.target);
  const me = concreteSource(source, myLanguages);
  const turns = useConversation((state) => state.turns);
  const autoSpeak = useConversation((state) => state.autoSpeak);
  const [speaker, setSpeaker] = useState<Speaker>('me');
  const requests = useRef(new Set<AbortController>());
  // Read when a translation lands: reading it aloud while someone speaks would feed the microphone.
  const micLive = useRef(false);

  useSpeechRecognitionEvent('start', () => {
    micLive.current = true;
  });
  useSpeechRecognitionEvent('end', () => {
    micLive.current = false;
  });
  useSpeechRecognitionEvent('error', () => {
    micLive.current = false;
  });

  useEffect(() => {
    useConversation.getState().setLanguages(me, them);
  }, [me, them]);

  // Every way out (close button, Android back) unmounts the screen: cancel, go quiet, keep the session in history.
  useEffect(() => {
    const pending = requests.current;
    return () => {
      for (const controller of pending) controller.abort();
      stopSpeaking();
      finishConversation();
    };
  }, []);

  const languageOf = (who: Speaker): LanguageCode => (who === 'me' ? me : them);

  async function translateTurn(turnId: string, from: Speaker, text: string) {
    const target = languageOf(from === 'me' ? 'them' : 'me');
    const controller = new AbortController();
    requests.current.add(controller);
    try {
      const result = await getTranslationService().translate(
        { text, source: languageOf(from), target },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      useConversation.getState().resolveTurn(turnId, result.text);
      if (useConversation.getState().autoSpeak && !micLive.current) {
        speak({ id: turnId, text: result.text, language: target });
      }
    } catch (error) {
      if (!controller.signal.aborted) useConversation.getState().failTurn(turnId, toUserFacingError(error).message);
    } finally {
      requests.current.delete(controller);
    }
  }

  const recognizer = useSpeechRecognizer({
    language: languageOf(speaker),
    onFinal: (text) => {
      const turn = useConversation.getState().addTurn(speaker, text);
      void translateTurn(turn.id, speaker, text);
    },
  });

  function toggleMic(who: Speaker) {
    if (recognizer.status === 'requesting') return;
    if (recognizer.status === 'listening') {
      if (who !== speaker) return;
      haptic('light');
      recognizer.stop();
      return;
    }
    haptic('light');
    setSpeaker(who);
    void recognizer.startIn(languageOf(who));
  }

  function retry(turn: PendingTurn) {
    // shortcut: the store has no retry action, so the turn goes back to "translating" here; add one if another screen needs it.
    useConversation.setState((state) => ({
      turns: state.turns.map(
        (item): PendingTurn => (item.id === turn.id ? { ...item, status: 'translating', error: undefined } : item),
      ),
    }));
    void translateTurn(turn.id, turn.speaker, turn.sourceText);
  }

  function chooseLanguage(side: 'source' | 'target') {
    recognizer.stop();
    router.push({ pathname: '/choose-language', params: { side } });
  }

  function openSettings() {
    recognizer.stop();
    router.push('/settings');
  }

  function setAutoSpeak(value: boolean) {
    if (!value) stopSpeaking();
    useConversation.getState().setAutoSpeak(value);
  }

  return {
    me,
    them,
    turns,
    autoSpeak,
    speaker,
    status: recognizer.status,
    interim: recognizer.interim,
    canAskAgain: recognizer.canAskAgain,
    errorMessage: recognizer.errorMessage,
    toggleMic,
    retry,
    chooseLanguage,
    openSettings,
    setAutoSpeak,
    listenAgain: () => void recognizer.startIn(languageOf(speaker)),
    /** Recording happens on unmount (see above), so closing is only navigation. */
    close: () => (router.canGoBack() ? router.back() : router.replace('/')),
    typeInstead: () => router.dismissTo('/'),
  };
}
