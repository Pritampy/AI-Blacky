import { useState, useCallback, useRef, useEffect } from 'react';

interface UseVoiceOptions {
  onComplete?: (text: string) => void;
}

export function useVoice(options: UseVoiceOptions = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const isSpeechDetectedRef = useRef(false);
  const silenceStartRef = useRef<number>(0);
  const animationFrameRef = useRef<number>(0);
  const isListeningRef = useRef(false);

  const isSupported =
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== 'undefined';

  const stopAudioContext = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = 0;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(console.error);
      audioContextRef.current = null;
    }
  };

  const cleanup = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    stopAudioContext();
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const startListening = useCallback(async () => {
    if (!isSupported) {
      setError('Voice input is not supported in this environment.');
      return;
    }

    cleanup();
    setError(null);
    setTranscript('');
    chunksRef.current = [];
    isSpeechDetectedRef.current = false;
    silenceStartRef.current = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
      });
      streamRef.current = stream;

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;
      const analyser = audioContext.createAnalyser();
      analyser.minDecibels = -70; // Adjust for room noise
      analyser.fftSize = 512;
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const SILENCE_THRESHOLD_MS = 2000;

      const checkAudioLevel = () => {
        if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;

        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;

        if (avg > 15) { // Empirically, decent volume
          isSpeechDetectedRef.current = true;
          silenceStartRef.current = 0;
        } else if (isSpeechDetectedRef.current) {
          if (silenceStartRef.current === 0) {
            silenceStartRef.current = Date.now();
          } else if (Date.now() - silenceStartRef.current > SILENCE_THRESHOLD_MS) {
            // Auto stop recording due to silence
            mediaRecorderRef.current.stop();
            return;
          }
        }

        animationFrameRef.current = requestAnimationFrame(checkAudioLevel);
      };

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm',
      });

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        stopAudioContext();
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }

        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        chunksRef.current = [];

        if (audioBlob.size < 1000) {
          setError('No audio captured. Please try again.');
          setIsListening(false);
          return;
        }

        setIsTranscribing(true);
        try {
          const arrayBuffer = await audioBlob.arrayBuffer();
          const text = await window.electronAPI.speechTranscribe(arrayBuffer);
          const trimmed = text?.trim();
          if (trimmed) {
            setTranscript(trimmed);
            if (options.onComplete) {
              options.onComplete(trimmed);
            }
          } else {
            setError('No transcription returned.');
          }
        } catch (err: any) {
          setError(err.message || 'Transcription failed.');
        } finally {
          setIsTranscribing(false);
          setIsListening(false);
        }
      };

      mediaRecorder.onerror = () => {
        setError('Recording failed.');
        setIsListening(false);
        cleanup();
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(250);
      setIsListening(true);
      isListeningRef.current = true;
      
      animationFrameRef.current = requestAnimationFrame(checkAudioLevel);
    } catch (err: any) {
      if (err.name === 'NotAllowedError') setError('Microphone access denied.');
      else if (err.name === 'NotFoundError') setError('No microphone found.');
      else setError(err.message || 'Failed to start recording.');
      setIsListening(false);
      cleanup();
    }
  }, [isSupported, cleanup, options?.onComplete]);

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  const stopListening = useCallback(() => {
    // If we manually stop, cancel the frame checks and stop media
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (isListeningRef.current) stopListening();
    else startListening();
  }, [startListening, stopListening]);

  const clearTranscript = useCallback(() => setTranscript(''), []);

  return {
    isListening,
    isTranscribing,
    transcript,
    error,
    isSupported,
    startListening,
    stopListening,
    toggleListening,
    clearTranscript,
  };
}
