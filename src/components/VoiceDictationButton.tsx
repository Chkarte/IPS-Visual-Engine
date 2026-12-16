import React, { useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { transcribeAudioWithGemini } from '../services/geminiClient';

interface VoiceDictationButtonProps {
  onTranscript: (text: string) => void;
  onNotify?: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
  disabled?: boolean;
  compact?: boolean;
  label?: string;
  className?: string;
}

export const VoiceDictationButton: React.FC<VoiceDictationButtonProps> = ({
  onTranscript,
  onNotify,
  disabled = false,
  compact = false,
  label = 'Dictar',
  className = '',
}) => {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const handleToggle = async () => {
    if (disabled || transcribing) return;

    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify?.('warning', 'Tu navegador no soporta grabación de audio en este entorno.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stopTracks();
        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        if (blob.size < 200) return;

        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result ?? '');
              const idx = result.indexOf(',');
              resolve(idx >= 0 ? result.slice(idx + 1) : result);
            };
            reader.onerror = () => reject(new Error('No se pudo procesar el audio.'));
            reader.readAsDataURL(blob);
          });

          const text = await transcribeAudioWithGemini(base64, mimeType.split(';')[0]);
          if (text) {
            onTranscript(text);
          } else {
            onNotify?.('info', 'No se detectó voz clara en la grabación.');
          }
        } catch (err) {
          onNotify?.(
            'error',
            err instanceof Error ? err.message : 'No se pudo transcribir el dictado de voz.'
          );
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
    } catch {
      stopTracks();
      onNotify?.('error', 'No se pudo acceder al micrófono. Verifica los permisos del navegador.');
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
      disabled={disabled || transcribing}
      title={recording ? 'Detener dictado' : 'Dictar por voz con Gemini'}
      className={`inline-flex items-center gap-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 ${
        compact ? 'px-2.5 py-1 text-[11.5px]' : 'px-3 py-1.5 text-[12px]'
      } ${
        recording
          ? 'bg-red-500/20 border-red-400/50 text-red-200 hover:bg-red-500/30'
          : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.09] text-[#D1D5DB]'
      } ${className}`}
    >
      {transcribing ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A93C]" />
      ) : recording ? (
        <Square className="w-3 h-3 fill-current text-red-300" />
      ) : (
        <Mic className="w-3.5 h-3.5 text-[#9AA2AE]" />
      )}
      <span>{transcribing ? 'Transcribiendo…' : recording ? 'Detener' : label}</span>
    </button>
  );
};
