
import { useEffect, useRef, useState } from 'react';
import { Mic, Square, RotateCcw } from 'lucide-react';
import AudioVisualizer from './AudioVisualizer';
import DogMascot from './DogMascot';
import { recognize } from '../services/api';
import type { Song } from '../types';

export default function MicrophoneRecognition({
  onFound
}: {
  onFound: (song: Song) => void;
}) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(12);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [foundSong, setFoundSong] = useState<Song | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | null>(null);
  const mediaRef = useRef<MediaStream | null>(null);

  const cleanup = () => {
    if (timer.current) {
      window.clearInterval(timer.current);
      timer.current = null;
    }

    mediaRef.current?.getTracks().forEach(track => track.stop());
    mediaRef.current = null;
    setStream(null);
    window.dispatchEvent(new CustomEvent('tunepup:main-recorder-stopped'));
  };

  useEffect(() => {
    const handleStopRequest = () => {
      if (recorder.current?.state === 'recording') {
        recorder.current.stop();
      }
    };
    window.addEventListener('tunepup:stop-main-recorder', handleStopRequest);
    return () => {
      window.removeEventListener('tunepup:stop-main-recorder', handleStopRequest);
    };
  }, []);

  const start = async () => {
    window.dispatchEvent(new CustomEvent('tunepup:main-recorder-started'));
    setError('');
    setSeconds(12);

    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      mediaRef.current = media;
      setStream(media);
      setFoundSong(null);
      chunks.current = [];

      const mime = MediaRecorder.isTypeSupported(
        'audio/webm;codecs=opus'
      )
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      const rec = new MediaRecorder(media, { mimeType: mime });
      recorder.current = rec;

      rec.ondataavailable = event => {
        if (event.data.size) {
          chunks.current.push(event.data);
        }
      };

      rec.onstop = async () => {
        cleanup();
        setStatus('processing');

        try {
          const result = await recognize(
            new Blob(chunks.current, { type: mime })
          );

          if (result.song) {
            setFoundSong(result.song);
            onFound(result.song);
            setStatus('found');
          } else {
            setError(
              result.message ||
              'No song detected. Try again with the music a little louder.'
            );
            setStatus('error');
          }
        } catch (e) {
          setError(
            e instanceof Error ? e.message : 'Recognition failed'
          );
          setStatus('error');
        }
      };

      rec.start();
      setStatus('listening');

      timer.current = window.setInterval(() => {
        setSeconds(current => {
          if (current <= 1) {
            if (timer.current) {
              window.clearInterval(timer.current);
              timer.current = null;
            }

            recorder.current?.stop();
            return 0;
          }

          return current - 1;
        });
      }, 1000);

    } catch (e) {
      setError(
        e instanceof Error && e.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow access in your browser settings and retry.'
          : e instanceof Error && e.name === 'NotFoundError'
            ? 'No microphone was found on this device.'
            : 'Could not access the microphone.'
      );

      setStatus('error');
    }
  };

  const stop = () => {
    if (recorder.current?.state === 'recording') {
      recorder.current.stop();
    }
  };

  const retry = () => {
    cleanup();
    setStatus('idle');
    setError('');
    setFoundSong(null);
  };

  const mascotState =
    status === 'listening'
      ? seconds % 4 < 2
        ? 'listening'
        : 'dancing'
      : status === 'found'
        ? 'found'
        : 'idle';

  return (
    <section className="listen-panel">
      <div className="listen-top">
        <div>
          <span className="eyebrow">SONG RECOGNITION</span>
          <h2>Let TunePup listen.</h2>
          <p className="muted">
            Play music nearby. We’ll capture up to 12 seconds.
          </p>
        </div>

        <DogMascot state={mascotState} />
      </div>

      <div className="listen-center">
        {status === 'listening' ? (
          <>
            <AudioVisualizer stream={stream} />

            <div className="countdown">
              {seconds}s <span className="muted">remaining</span>
            </div>

            <button className="primary-btn" onClick={stop}>
              <Square size={16} /> Stop listening
            </button>
          </>
        ) : status === 'processing' ? (
          <div className="loading-line">
            Listening to your sample…
          </div>
        ) : status === 'found' ? (
          <div className="success-note">
            Song identified and added to your history.
          </div>
        ) : (
          <button
            className="mic-button"
            onClick={start}
            aria-label="Start microphone recognition"
          >
            <Mic size={30} />
          </button>
        )}

        {status === 'idle' && (
          <p className="muted">Tap the microphone to start</p>
        )}

        {status === 'error' && (
          <div className="error-note">
            {error}
            <button className="text-btn" onClick={retry}>
              <RotateCcw size={14} /> Try again
            </button>
          </div>
        )}

        {status === 'found' && foundSong && (
          <div className="found-song">
            <img
              src={
                foundSong.artwork ||
                'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=300'
              }
              alt="Album artwork"
            />
            <div>
              <strong>{foundSong.title}</strong>
              <span>{foundSong.artist}</span>
              <small>{foundSong.album}</small>
            </div>
          </div>
        )}

        {(status === 'found' || status === 'error') && (
          <button className="secondary-btn" onClick={retry}>
            Listen to another song
          </button>
        )}
      </div>
    </section>
  );
}
