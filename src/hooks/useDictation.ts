import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { PermissionsAndroid } from 'react-native';
import type { TextContentHandle } from '@/components/ui';
import { KaoriDictation } from '@/modules/kaori-dictation';
import { useHapticFeedback } from './useHapticFeedback';

let lastId = 0;

/** The mic button of an editor. Dictation ends when `editing` does, or when the screen closes. */
export function useDictation(editorRef: RefObject<TextContentHandle | null>, editing: boolean) {
  const { notificationWarning } = useHapticFeedback();
  const [isListening, setIsListening] = useState(false);
  // The session this screen started; events of any other are not for it.
  const idRef = useRef<number | null>(null);
  // False while the permission is still being asked for.
  const startedRef = useRef(false);

  const finish = useCallback(() => {
    idRef.current = null;
    startedRef.current = false;
    setIsListening(false);
  }, []);

  useEffect(() => {
    if (!KaoriDictation) return;
    const subscriptions = [
      KaoriDictation.addListener('transcript', ({ id, text, isFinal }) => {
        if (id === idRef.current) editorRef.current?.updateDictation(text, isFinal);
      }),
      KaoriDictation.addListener('end', ({ id, error }) => {
        if (id !== idRef.current) return;
        // Settles a phrase that got no final version.
        editorRef.current?.updateDictation('', true);
        if (error) {
          console.warn('Dictation failed:', error);
          notificationWarning();
        }
        finish();
      }),
    ];
    return () => subscriptions.forEach((sub) => sub.remove());
  }, [editorRef, notificationWarning, finish]);

  useEffect(() => {
    if (!editing) return;
    return () => {
      if (idRef.current === null) return;
      KaoriDictation?.abort();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- the editor there is now, if any
      editorRef.current?.endDictation();
      finish();
    };
  }, [editorRef, editing, finish]);

  async function start() {
    if (!KaoriDictation) return;
    const id = ++lastId;
    idRef.current = id;
    setIsListening(true);
    editorRef.current?.beginDictation();
    const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    // Stopped while the permission was being asked for.
    if (idRef.current !== id) return;
    if (answer !== PermissionsAndroid.RESULTS.GRANTED) {
      notificationWarning();
      finish();
      return;
    }
    startedRef.current = true;
    KaoriDictation.start(id);
  }

  function handleMic() {
    if (idRef.current === null) start();
    else if (startedRef.current)
      KaoriDictation?.stop(); // the last words still arrive
    else finish();
  }

  return { isListening, handleMic };
}
