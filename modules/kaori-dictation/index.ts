import { requireOptionalNativeModule, type NativeModule } from 'expo';

type Events = {
  transcript: (event: { id: number; text: string; isFinal: boolean }) => void;
  end: (event: { id: number; error: string | null }) => void;
  downloadProgress: (event: { progress: number }) => void;
  downloadEnd: (event: { error: string | null }) => void;
};

declare class KaoriDictationModule extends NativeModule<Events> {
  isModelDownloaded(): boolean;
  isDownloading(): boolean;
  downloadModel(): void;
  deleteModel(): Promise<void>;
  start(id: number): void;
  stop(): void;
  abort(): void;
}

/** Speech recognition on the phone itself. Android only: null elsewhere, and in Expo Go. */
export const KaoriDictation = requireOptionalNativeModule<KaoriDictationModule>('KaoriDictation');
