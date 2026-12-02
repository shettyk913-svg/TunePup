import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Heart,
  Mic,
  MicOff,
  Music,
  Music2,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  X
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Song } from '../types';
import { recognize, sendChat, type ChatTurn } from '../services/api';
import {
  pickSupportedAudioMimeType,
  prepareRecordedAudio,
  prepareUploadedAudio
} from '../utils/audioFormat';
import ChatMascotAvatar from './ChatMascotAvatar';
import './ChatWidget.css';

export type AppPage = 'Home' | 'Listen' | 'Search' | 'Favourites' | 'History';

type ChatWidgetProps = {
  currentPage: AppPage;
  favourites: Song[];
  history: Song[];
  onNavigate: (page: AppPage) => void;
  onSearch: (query: string) => void | Promise<void>;
  onToggleFavourite: (song: Song) => void;
  onConfirmSong: (song: Song) => void;
};

type ChatMessage = {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  songs?: Song[];
  detailedSongCard?: boolean;
  quickReplies?: string[];
  actionButton?: {
    label: string;
    onClick: () => void;
  };
};

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: ((ev: Event) => void) | null;
  onsoundstart: ((ev: Event) => void) | null;
  onspeechstart: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const INITIAL_QUICK_REPLIES = [
  'Identify a song',
  'Search by lyrics',
  'My history',
  'My favourites'
];

const SILENCE_TIMEOUT_MS = 8000;
const AUTO_SEND_DELAY_MS = 850;
const SONG_RECORD_SECONDS = 12;
const MIN_SONG_SECONDS = 5;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function createGreetingMessage(): ChatMessage {
  return {
    id: `greeting-${Date.now()}`,
    sender: 'bot',
    text: "Hi! I'm TuneTrace 🎧 Ask me about songs, artists, or how to identify a track.",
    quickReplies: INITIAL_QUICK_REPLIES
  };
}

function ChatSongCard({
  song,
  isFavourite,
  detailed = false,
  onToggleFavourite,
  onConfirmSong
}: {
  song: Song;
  isFavourite: boolean;
  detailed?: boolean;
  onToggleFavourite: (song: Song) => void;
  onConfirmSong: (song: Song) => void;
}) {
  const [cover, setCover] = useState(song.artwork || '');

  useEffect(() => {
    let cancelled = false;
    if (song.artwork) {
      setCover(song.artwork);
      return;
    }

    async function fetchArtwork() {
      try {
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(
            `${song.title} ${song.artist}`
          )}&entity=song&country=in&limit=5`
        );
        if (!res.ok) return;
        const data = await res.json();
        const first = (data.results || [])[0];
        if (first?.artworkUrl100 && !cancelled) {
          setCover(first.artworkUrl100.replace(/100x100bb/g, '300x300bb'));
        }
      } catch {
        // Silently keep placeholder icon
      }
    }

    fetchArtwork();
    return () => {
      cancelled = true;
    };
  }, [song.id, song.title, song.artist, song.artwork]);

  const externalLink =
    song.spotifyUrl ||
    song.youtubeUrl ||
    `https://open.spotify.com/search/${encodeURIComponent(`${song.title} ${song.artist}`)}`;
  const externalLabel = song.spotifyUrl
    ? 'Open in Spotify'
    : song.youtubeUrl
      ? 'Open in YouTube'
      : 'Open in Spotify';

  if (detailed) {
    return (
      <div className="tt-song-card tt-song-card-detailed">
        <div className="tt-song-card-top">
          {cover ? (
            <img
              src={cover}
              alt={`${song.title} album art`}
              className="tt-song-cover tt-song-cover-lg"
              onError={() => setCover('')}
            />
          ) : (
            <div className="tt-song-cover tt-song-cover-lg" aria-hidden="true">
              <Music2 size={22} />
            </div>
          )}

          <div className="tt-song-meta">
            <div className="tt-song-title" title={song.title}>
              {song.title}
            </div>
            <div className="tt-song-artist" title={song.artist}>
              {song.artist}
            </div>
            {(song.album || song.year) && (
              <div className="tt-song-album" title={song.album || ''}>
                {song.album || 'Single'}
                {song.year ? ` · ${song.year}` : ''}
              </div>
            )}
          </div>
        </div>

        <div className="tt-song-card-buttons">
          <button
            type="button"
            className={`tt-card-action-btn ${isFavourite ? 'liked' : ''}`}
            onClick={() => onToggleFavourite(song)}
          >
            <Heart size={13} fill={isFavourite ? 'currentColor' : 'none'} />
            {isFavourite ? 'Added to favourites' : 'Add to favourites'}
          </button>

          {(song.spotifyUrl || song.youtubeUrl) && (
            <a
              href={externalLink}
              target="_blank"
              rel="noreferrer"
              className="tt-card-action-btn"
              onClick={() => onConfirmSong(song)}
            >
              <ExternalLink size={13} />
              {externalLabel}
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="tt-song-card">
      {cover ? (
        <img
          src={cover}
          alt={`${song.title} cover`}
          className="tt-song-cover"
          onError={() => setCover('')}
        />
      ) : (
        <div className="tt-song-cover" aria-hidden="true">
          <Music2 size={18} />
        </div>
      )}

      <div className="tt-song-meta">
        <div className="tt-song-title" title={song.title}>
          {song.title}
        </div>
        <div className="tt-song-artist" title={song.artist}>
          {song.artist}
          {song.year ? ` · ${song.year}` : ''}
        </div>
      </div>

      <div className="tt-song-actions">
        <button
          type="button"
          className={`tt-song-fav-btn ${isFavourite ? 'liked' : ''}`}
          onClick={() => onToggleFavourite(song)}
          aria-label={isFavourite ? `Remove ${song.title} from favourites` : `Save ${song.title} to favourites`}
          title={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
        >
          <Heart size={13} fill={isFavourite ? 'currentColor' : 'none'} />
        </button>
        <a
          href={externalLink}
          target="_blank"
          rel="noreferrer"
          className="tt-song-link-btn"
          onClick={() => onConfirmSong(song)}
          aria-label={`Open ${song.title}`}
          title="Open song link"
        >
          <ExternalLink size={13} />
        </a>
      </div>
    </div>
  );
}

export default function ChatWidget({
  currentPage,
  favourites,
  history,
  onNavigate,
  onSearch,
  onToggleFavourite,
  onConfirmSong
}: ChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createGreetingMessage()]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // Voice typing (Web Speech API) state
  const [isListening, setIsListening] = useState(false);
  const [autoSendVoice, setAutoSendVoice] = useState(true);

  // Song identification (MediaRecorder + /api/recognize) state
  const [isSongRecording, setIsSongRecording] = useState(false);
  const [songSecondsLeft, setSongSecondsLeft] = useState(SONG_RECORD_SECONDS);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;
  const isVoiceSupported = Boolean(SpeechRecognitionCtor);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Speech recognition refs
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const autoSendTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef('');
  const isListeningRef = useRef(false);
  const abortSilentRef = useRef(false);
  const errorHandledRef = useRef(false);
  const fallbackLangRef = useRef<'en-IN' | 'en-US'>('en-IN');

  // Song recording refs
  const songRecorderRef = useRef<MediaRecorder | null>(null);
  const songStreamRef = useRef<MediaStream | null>(null);
  const songChunksRef = useRef<Blob[]>([]);
  const songIntervalRef = useRef<number | null>(null);
  const songCancelRef = useRef(false);
  const songStartTimeRef = useRef(0);
  const songMimeRef = useRef('');
  const isSongRecordingRef = useRef(false);
  const startSongListeningRef = useRef<() => void>(() => {});

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (autoSendTimerRef.current !== null) {
      window.clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
  }, []);

  const releaseSongMedia = useCallback(() => {
    if (songIntervalRef.current !== null) {
      window.clearInterval(songIntervalRef.current);
      songIntervalRef.current = null;
    }
    songStreamRef.current?.getTracks().forEach(track => track.stop());
    songStreamRef.current = null;
    songRecorderRef.current = null;
    isSongRecordingRef.current = false;
    setIsSongRecording(false);
  }, []);

  const appendBotMessage = useCallback((partial: Omit<ChatMessage, 'id' | 'sender'>) => {
    setMessages(prev => [
      ...prev,
      {
        id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender: 'bot',
        ...partial
      }
    ]);
  }, []);

  const stopListening = useCallback((options?: { silentAbort?: boolean }) => {
    if (options?.silentAbort) {
      abortSilentRef.current = true;
    }
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    const rec = recognitionRef.current;
    if (rec) {
      try {
        if (options?.silentAbort) {
          rec.abort();
        } else {
          rec.stop();
        }
      } catch {
        // Ignore errors when recognition is already stopped
      }
    }
    if (options?.silentAbort) {
      recognitionRef.current = null;
      isListeningRef.current = false;
      setIsListening(false);
    }
  }, []);

  const cancelSongRecording = useCallback(
    (options?: { silent?: boolean }) => {
      if (!isSongRecordingRef.current && !songRecorderRef.current && !songStreamRef.current) {
        return;
      }
      songCancelRef.current = true;
      const rec = songRecorderRef.current;
      if (rec && rec.state === 'recording') {
        try {
          rec.stop();
        } catch {
          releaseSongMedia();
        }
      } else {
        releaseSongMedia();
      }
      if (!options?.silent) {
        appendBotMessage({
          text: 'Song listening cancelled.',
          quickReplies: INITIAL_QUICK_REPLIES
        });
      }
    },
    [releaseSongMedia, appendBotMessage]
  );

  const identifyAudioBlob = useCallback(
    async (rawBlob: Blob, filename: string, isRecorded: boolean) => {
      setIsTyping(true);
      try {
        const result = await recognize(rawBlob, filename);

        if (result.song) {
          onConfirmSong(result.song);
          appendBotMessage({
            text: `Found it! Here's your match:`,
            songs: [result.song],
            detailedSongCard: true
          });
          appendBotMessage({
            text: 'Want to identify another song?',
            quickReplies: INITIAL_QUICK_REPLIES
          });
        } else {
          appendBotMessage({
            text: "I couldn't recognise that one. Try again with the music a bit louder and closer to the mic.",
            actionButton: {
              label: 'Try again',
              onClick: () => startSongListeningRef.current()
            },
            quickReplies: INITIAL_QUICK_REPLIES
          });
        }
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : isRecorded
              ? 'Something went wrong while identifying the recording. Please try again.'
              : 'Something went wrong while identifying the audio file. Please try again.';
        appendBotMessage({
          text: message,
          actionButton: isRecorded
            ? {
                label: 'Try again',
                onClick: () => startSongListeningRef.current()
              }
            : undefined,
          quickReplies: INITIAL_QUICK_REPLIES
        });
      } finally {
        setIsTyping(false);
      }
    },
    [onConfirmSong, appendBotMessage]
  );

  const startSongListening = useCallback(async () => {
    if (isSongRecordingRef.current || isTyping) return;

    // Stop speech recognition & main page recorder before accessing mic
    if (isListeningRef.current) {
      stopListening({ silentAbort: true });
    }
    window.dispatchEvent(new CustomEvent('tunepup:stop-main-recorder'));

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      appendBotMessage({
        text: "Your browser doesn't support audio recording here. Try uploading an audio file using the attachment icon instead."
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });

      songStreamRef.current = stream;
      songChunksRef.current = [];
      songCancelRef.current = false;

      const preferredMime = pickSupportedAudioMimeType();
      songMimeRef.current = preferredMime;

      const rec = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      songRecorderRef.current = rec;
      if (!songMimeRef.current && rec.mimeType) {
        songMimeRef.current = rec.mimeType;
      }

      rec.ondataavailable = event => {
        if (event.data && event.data.size > 0) {
          songChunksRef.current.push(event.data);
        }
      };

      rec.onerror = () => {
        const wasCancelled = songCancelRef.current;
        releaseSongMedia();
        if (!wasCancelled) {
          appendBotMessage({
            text: 'Recording failed. Please check your microphone and try again.',
            actionButton: {
              label: 'Try again',
              onClick: () => startSongListeningRef.current()
            }
          });
        }
      };

      rec.onstop = async () => {
        const wasCancelled = songCancelRef.current;
        const durationSec = (Date.now() - songStartTimeRef.current) / 1000;
        const mimeType = songMimeRef.current || rec.mimeType || 'audio/webm';
        const chunks = songChunksRef.current.slice();
        releaseSongMedia();

        if (wasCancelled) return;

        const rawBlob = new Blob(chunks, { type: mimeType });
        if (rawBlob.size < 512 || durationSec < 4.5) {
          appendBotMessage({
            text: 'The recording was empty or too short. Please capture at least 5 seconds of music and try again.',
            actionButton: {
              label: 'Try again',
              onClick: () => startSongListeningRef.current()
            }
          });
          return;
        }

        const prepared = await prepareRecordedAudio(rawBlob, mimeType);
        await identifyAudioBlob(prepared.blob, prepared.filename, true);
      };

      songStartTimeRef.current = Date.now();
      setSongSecondsLeft(SONG_RECORD_SECONDS);
      isSongRecordingRef.current = true;
      setIsSongRecording(true);

      rec.start(250);

      songIntervalRef.current = window.setInterval(() => {
        setSongSecondsLeft(prev => {
          if (prev <= 1) {
            if (songIntervalRef.current !== null) {
              window.clearInterval(songIntervalRef.current);
              songIntervalRef.current = null;
            }
            if (songRecorderRef.current?.state === 'recording') {
              songRecorderRef.current.stop();
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      releaseSongMedia();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        appendBotMessage({
          text: 'Microphone access is blocked. Please allow it in your browser settings.'
        });
      } else if (name === 'NotFoundError') {
        appendBotMessage({
          text: 'No microphone was found on this device. You can also upload an audio file using the paperclip icon.'
        });
      } else {
        appendBotMessage({
          text: 'Could not start song recording. Please check your microphone and try again.',
          actionButton: {
            label: 'Try again',
            onClick: () => startSongListeningRef.current()
          }
        });
      }
    }
  }, [isTyping, stopListening, appendBotMessage, releaseSongMedia, identifyAudioBlob]);

  useEffect(() => {
    startSongListeningRef.current = () => {
      void startSongListening();
    };
  }, [startSongListening]);

  const stopSongRecordingEarly = () => {
    const elapsed = SONG_RECORD_SECONDS - songSecondsLeft;
    if (elapsed < MIN_SONG_SECONDS) return;
    if (songRecorderRef.current?.state === 'recording') {
      songRecorderRef.current.stop();
    }
  };

  // Auto-scroll to latest message or listening indicator
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isOpen, isListening, isSongRecording]);

  // Esc key closes chat
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Stop voice recognition & song recording when chat closes
  useEffect(() => {
    if (!isOpen) {
      stopListening({ silentAbort: true });
      cancelSongRecording({ silent: true });
      if (autoSendTimerRef.current !== null) {
        window.clearTimeout(autoSendTimerRef.current);
        autoSendTimerRef.current = null;
      }
    }
  }, [isOpen, stopListening, cancelSongRecording]);

  // Coordinate with main song recorder & cleanup on unmount
  useEffect(() => {
    const handleMainRecorderStart = () => {
      if (isListeningRef.current) {
        stopListening({ silentAbort: true });
      }
      if (isSongRecordingRef.current) {
        cancelSongRecording({ silent: true });
      }
    };
    window.addEventListener('tunepup:main-recorder-started', handleMainRecorderStart);
    return () => {
      window.removeEventListener('tunepup:main-recorder-started', handleMainRecorderStart);
      stopListening({ silentAbort: true });
      cancelSongRecording({ silent: true });
      clearTimers();
    };
  }, [stopListening, cancelSongRecording, clearTimers]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isTyping) return;

      if (autoSendTimerRef.current !== null) {
        window.clearTimeout(autoSendTimerRef.current);
        autoSendTimerRef.current = null;
      }

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender: 'user',
        text
      };

      setMessages(prev => [...prev, userMsg]);
      setInput('');

      const lower = text.toLowerCase();

      // Trigger in-chat song listening when "Identify a song" is selected
      if (lower === 'identify a song') {
        void startSongListening();
        return;
      }

      if (lower === 'open listen') {
        onNavigate('Listen');
        appendBotMessage({
          text: "I've opened the Listen page! Tap the microphone there to identify a track."
        });
        return;
      }

      if (lower === 'search by lyrics') {
        onNavigate('Search');
        appendBotMessage({
          text: 'Switched to Search! Type or speak any remembered lyrics, artist, or mood here—or in the main search bar.'
        });
        return;
      }

      if (lower === 'my history' || lower === 'show my history' || lower === 'open history') {
        onNavigate('History');
        if (history.length === 0) {
          appendBotMessage({
            text: 'Your listening history is empty right now. Tap the music note button below to identify a song!'
          });
        } else {
          appendBotMessage({
            text: `Here are your recently identified songs (${history.length} total):`,
            songs: history.slice(0, 4)
          });
        }
        return;
      }

      if (
        lower === 'my favourites' ||
        lower === 'my favorites' ||
        lower === 'show my favourites' ||
        lower === 'show my favorites'
      ) {
        onNavigate('Favourites');
        if (favourites.length === 0) {
          appendBotMessage({
            text: "You haven't saved any favourites yet. Tap the heart icon on any song card to save it!"
          });
        } else {
          appendBotMessage({
            text: `You have ${favourites.length} favourite song${favourites.length === 1 ? '' : 's'} saved:`,
            songs: favourites.slice(0, 4)
          });
        }
        return;
      }

      // General AI conversation + song recommendations via backend gateway
      setIsTyping(true);
      try {
        const recentTurns: ChatTurn[] = messages
          .slice(-8)
          .map(m => ({
            role: m.sender === 'user' ? 'user' : 'model',
            text: m.text
          }));

        const data = await sendChat(text, recentTurns, {
          currentPage,
          favouritesCount: favourites.length,
          historyCount: history.length
        });

        let extraSongs: Song[] | undefined = data.songs?.length ? data.songs : undefined;
        let actionButton: ChatMessage['actionButton'];

        if (data.action === 'identify') {
          void startSongListening();
          return;
        } else if (data.action === 'history') {
          onNavigate('History');
          if (!extraSongs && history.length) {
            extraSongs = history.slice(0, 4);
          }
        } else if (data.action === 'favourites') {
          onNavigate('Favourites');
          if (!extraSongs && favourites.length) {
            extraSongs = favourites.slice(0, 4);
          }
        } else if (data.action === 'search') {
          if (data.searchQuery) {
            actionButton = {
              label: `Search "${data.searchQuery}" in full catalogue`,
              onClick: () => void onSearch(data.searchQuery)
            };
          } else {
            onNavigate('Search');
          }
        } else if (data.searchQuery) {
          actionButton = {
            label: `Explore "${data.searchQuery}" in Search`,
            onClick: () => void onSearch(data.searchQuery)
          };
        }

        appendBotMessage({
          text: data.reply,
          songs: extraSongs,
          actionButton
        });
      } catch {
        appendBotMessage({
          text: 'Something went wrong, please try again.'
        });
      } finally {
        setIsTyping(false);
      }
    },
    [
      isTyping,
      startSongListening,
      onNavigate,
      appendBotMessage,
      history,
      favourites,
      messages,
      currentPage,
      onSearch
    ]
  );

  const startRecognitionWithLang = useCallback(
    (lang: 'en-IN' | 'en-US') => {
      if (!SpeechRecognitionCtor) return;

      // Stop song recording & main page recorder so mic is never shared
      if (isSongRecordingRef.current) {
        cancelSongRecording({ silent: true });
      }
      window.dispatchEvent(new CustomEvent('tunepup:stop-main-recorder'));

      clearTimers();
      transcriptRef.current = '';
      abortSilentRef.current = false;
      errorHandledRef.current = false;
      fallbackLangRef.current = lang;

      const recognition = new SpeechRecognitionCtor();
      recognition.lang = lang;
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      const resetSilenceTimer = () => {
        if (silenceTimerRef.current !== null) {
          window.clearTimeout(silenceTimerRef.current);
        }
        silenceTimerRef.current = window.setTimeout(() => {
          stopListening();
        }, SILENCE_TIMEOUT_MS);
      };

      recognition.onstart = () => {
        isListeningRef.current = true;
        setIsListening(true);
        resetSilenceTimer();
      };

      recognition.onsoundstart = () => {
        resetSilenceTimer();
      };

      recognition.onspeechstart = () => {
        resetSilenceTimer();
      };

      recognition.onresult = event => {
        resetSilenceTimer();
        let finalText = '';
        let interimText = '';

        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const textPiece = result?.[0]?.transcript || '';
          if (result.isFinal) {
            finalText += textPiece;
          } else {
            interimText += textPiece;
          }
        }

        const combined = `${finalText} ${interimText}`.replace(/\s+/g, ' ').trimStart();
        transcriptRef.current = combined;
        setInput(combined);
      };

      recognition.onerror = event => {
        const err = event.error;

        if (err === 'language-not-supported' && lang === 'en-IN') {
          errorHandledRef.current = true;
          abortSilentRef.current = true;
          try {
            recognition.abort();
          } catch {
            // Ignore
          }
          startRecognitionWithLang('en-US');
          return;
        }

        errorHandledRef.current = true;
        if (silenceTimerRef.current !== null) {
          window.clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }

        if (err === 'not-allowed' || err === 'service-not-allowed') {
          appendBotMessage({
            text: 'Microphone access is blocked. Please allow it in your browser settings.'
          });
        } else if (err === 'no-speech') {
          appendBotMessage({
            text: "I didn't catch that, please try again."
          });
        } else if (err !== 'aborted') {
          appendBotMessage({
            text: "I didn't catch that, please try again."
          });
        }
      };

      recognition.onend = () => {
        if (silenceTimerRef.current !== null) {
          window.clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        recognitionRef.current = null;
        isListeningRef.current = false;
        setIsListening(false);

        if (abortSilentRef.current) {
          abortSilentRef.current = false;
          return;
        }

        const finalTranscript = transcriptRef.current.trim();
        if (!finalTranscript) {
          if (!errorHandledRef.current) {
            appendBotMessage({
              text: "I didn't catch that, please try again."
            });
          }
          return;
        }

        setInput(finalTranscript);

        if (autoSendVoice) {
          autoSendTimerRef.current = window.setTimeout(() => {
            autoSendTimerRef.current = null;
            void sendMessage(finalTranscript);
          }, AUTO_SEND_DELAY_MS);
        } else {
          inputRef.current?.focus();
        }
      };

      try {
        recognition.start();
      } catch {
        isListeningRef.current = false;
        setIsListening(false);
        appendBotMessage({
          text: "I didn't catch that, please try again."
        });
      }
    },
    [
      SpeechRecognitionCtor,
      cancelSongRecording,
      clearTimers,
      stopListening,
      appendBotMessage,
      autoSendVoice,
      sendMessage
    ]
  );

  const toggleVoiceInput = () => {
    if (!isVoiceSupported) return;
    if (isListening) {
      stopListening();
    } else {
      startRecognitionWithLang(fallbackLangRef.current);
    }
  };

  const handleSongButtonClick = () => {
    if (isSongRecording) {
      stopSongRecordingEarly();
    } else {
      void startSongListening();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isTyping || isSongRecording) return;

    const prepared = prepareUploadedAudio(file);
    if (!prepared) {
      appendBotMessage({
        text: 'Please upload a valid audio file (MP3, WAV, M4A, OGG, or WebM).'
      });
      return;
    }

    if (file.size === 0) {
      appendBotMessage({
        text: 'That audio file appears to be empty. Please try another file.'
      });
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      appendBotMessage({
        text: 'That audio file is too large (max 5 MB). Please try a shorter clip.'
      });
      return;
    }

    setMessages(prev => [
      ...prev,
      {
        id: `user-file-${Date.now()}`,
        sender: 'user',
        text: `Uploaded audio: ${file.name}`
      }
    ]);

    await identifyAudioBlob(prepared.blob, prepared.filename, false);
  };

  const handleReset = () => {
    stopListening({ silentAbort: true });
    cancelSongRecording({ silent: true });
    clearTimers();
    setInput('');
    setIsTyping(false);
    setMessages([createGreetingMessage()]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isListening) {
      stopListening({ silentAbort: true });
    }
    void sendMessage(input);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (autoSendTimerRef.current !== null) {
      window.clearTimeout(autoSendTimerRef.current);
      autoSendTimerRef.current = null;
    }
    setInput(e.target.value);
  };

  const songElapsed = SONG_RECORD_SECONDS - songSecondsLeft;
  const canStopSongEarly = songElapsed >= MIN_SONG_SECONDS;
  const progressRatio = songSecondsLeft / SONG_RECORD_SECONDS;
  const ringCircumference = 2 * Math.PI * 16;
  const ringOffset = ringCircumference * (1 - progressRatio);
  const mascotListening = isListening || isSongRecording;

  return (
    <div className="tt-chat-root" aria-live="polite">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            className="tt-chat-window"
            role="dialog"
            aria-label="TuneTrace Assistant"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Header */}
            <header className="tt-chat-header">
              <div className="tt-header-left">
                <div className="tt-header-avatar">
                  <ChatMascotAvatar size={32} listening={mascotListening} />
                </div>
                <div className="tt-header-titles">
                  <div className="tt-header-title">TuneTrace Assistant</div>
                  <div className="tt-header-subtitle">
                    <span className="tt-status-dot" aria-hidden="true" />
                    <span>
                      {isSongRecording
                        ? 'Listening to music...'
                        : isListening
                          ? 'Listening...'
                          : 'Powered by AI'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="tt-header-actions">
                <button
                  type="button"
                  className="tt-icon-btn"
                  onClick={handleReset}
                  aria-label="Reset chat"
                  title="Reset chat"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  className="tt-icon-btn"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close chat"
                  title="Close chat"
                >
                  <X size={16} />
                </button>
              </div>
            </header>

            {/* Body */}
            <div className="tt-chat-body">
              {messages.map(msg => (
                <div key={msg.id} className={`tt-msg-row ${msg.sender}`}>
                  {msg.sender === 'bot' && (
                    <div className="tt-bot-avatar-sm" aria-hidden="true">
                      <ChatMascotAvatar size={22} />
                    </div>
                  )}

                  <div className="tt-msg-content">
                    <div className="tt-bubble">{msg.text}</div>

                    {msg.songs && msg.songs.length > 0 && (
                      <div className="tt-song-list">
                        {msg.songs.map(song => (
                          <ChatSongCard
                            key={song.id}
                            song={song}
                            detailed={Boolean(msg.detailedSongCard)}
                            isFavourite={favourites.some(f => f.id === song.id)}
                            onToggleFavourite={onToggleFavourite}
                            onConfirmSong={onConfirmSong}
                          />
                        ))}
                      </div>
                    )}

                    {msg.actionButton && (
                      <button
                        type="button"
                        className="tt-action-link"
                        onClick={msg.actionButton.onClick}
                      >
                        <Sparkles size={12} />
                        {msg.actionButton.label}
                      </button>
                    )}

                    {msg.quickReplies && msg.quickReplies.length > 0 && (
                      <div className="tt-chips-wrap">
                        {msg.quickReplies.map(chip => (
                          <button
                            key={chip}
                            type="button"
                            className="tt-chip-btn"
                            onClick={() => void sendMessage(chip)}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Active Song Listening Bot Bubble */}
              {isSongRecording && (
                <div className="tt-msg-row bot" aria-label="Listening to the music">
                  <div className="tt-bot-avatar-sm" aria-hidden="true">
                    <ChatMascotAvatar size={22} listening />
                  </div>
                  <div className="tt-msg-content">
                    <div className="tt-bubble tt-song-listen-bubble">
                      <div className="tt-song-listen-header">
                        <span>Listening to the music... 🎧</span>
                      </div>

                      <div className="tt-song-listen-visuals">
                        <div className="tt-progress-ring" aria-hidden="true">
                          <svg viewBox="0 0 40 40">
                            <circle className="tt-ring-bg" cx="20" cy="20" r="16" />
                            <circle
                              className="tt-ring-fg"
                              cx="20"
                              cy="20"
                              r="16"
                              strokeDasharray={ringCircumference}
                              strokeDashoffset={ringOffset}
                            />
                          </svg>
                          <span className="tt-ring-text">{songSecondsLeft}s</span>
                        </div>

                        <div className="tt-soundwave tt-song-wave" aria-hidden="true">
                          <span />
                          <span />
                          <span />
                          <span />
                          <span />
                          <span />
                          <span />
                        </div>
                      </div>

                      <div className="tt-song-listen-controls">
                        <button
                          type="button"
                          className="tt-listen-stop-btn"
                          onClick={stopSongRecordingEarly}
                          disabled={!canStopSongEarly}
                          title={
                            canStopSongEarly
                              ? 'Stop and identify now'
                              : `Record at least ${MIN_SONG_SECONDS} seconds`
                          }
                        >
                          <Square size={11} />
                          {canStopSongEarly
                            ? 'Stop'
                            : `Stop (${MIN_SONG_SECONDS - songElapsed}s)`}
                        </button>
                        <button
                          type="button"
                          className="tt-listen-cancel-btn"
                          onClick={() => cancelSongRecording()}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {isTyping && (
                <div className="tt-msg-row bot" aria-label="TuneTrace Assistant is typing">
                  <div className="tt-bot-avatar-sm" aria-hidden="true">
                    <ChatMascotAvatar size={22} />
                  </div>
                  <div className="tt-msg-content">
                    <div className="tt-bubble tt-typing-bubble">
                      <span className="tt-typing-dot" />
                      <span className="tt-typing-dot" />
                      <span className="tt-typing-dot" />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Speech-to-text listening indicator above input */}
            {isListening && (
              <div className="tt-listening-bar">
                <div className="tt-listening-left">
                  <div className="tt-soundwave" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <span>Listening...</span>
                </div>

                <button
                  type="button"
                  className="tt-mode-pill"
                  onClick={() => setAutoSendVoice(v => !v)}
                  title="Toggle auto-send after speaking or edit before sending"
                >
                  {autoSendVoice ? 'Auto-send: On' : 'Edit first'}
                </button>
              </div>
            )}

            {/* Footer */}
            <div className="tt-chat-footer">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac,.flac"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />

              <form className="tt-input-row" onSubmit={handleSubmit}>
                <button
                  type="button"
                  className="tt-attach-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isTyping || isSongRecording}
                  aria-label="Upload audio file"
                  title="Upload audio file"
                >
                  <Paperclip size={15} />
                </button>

                <input
                  ref={inputRef}
                  type="text"
                  className="tt-input"
                  value={input}
                  onChange={handleInputChange}
                  onFocus={() => {
                    if (autoSendTimerRef.current !== null) {
                      window.clearTimeout(autoSendTimerRef.current);
                      autoSendTimerRef.current = null;
                    }
                  }}
                  placeholder="Type a query..."
                  aria-label="Type a query"
                />

                <button
                  type="button"
                  className={`tt-mic-btn ${isListening ? 'listening' : ''}`}
                  onClick={toggleVoiceInput}
                  disabled={!isVoiceSupported || isSongRecording}
                  aria-label={
                    !isVoiceSupported
                      ? "Voice input isn't supported in this browser."
                      : isListening
                        ? 'Stop voice input'
                        : 'Start voice input'
                  }
                  title={
                    !isVoiceSupported
                      ? "Voice input isn't supported in this browser."
                      : isListening
                        ? 'Stop voice typing'
                        : 'Voice typing'
                  }
                >
                  {isVoiceSupported ? <Mic size={16} /> : <MicOff size={16} />}
                </button>

                <button
                  type="button"
                  className={`tt-song-btn ${isSongRecording ? 'listening' : ''}`}
                  onClick={handleSongButtonClick}
                  disabled={isTyping}
                  aria-label="Identify song"
                  title="Listen to a song"
                >
                  <Music size={16} />
                </button>

                <button
                  type="submit"
                  className="tt-send-btn"
                  disabled={!input.trim() || isTyping || isSongRecording}
                  aria-label="Send message"
                  title="Send message"
                >
                  <Send size={15} />
                </button>
              </form>

              <div className="tt-disclaimer">
                AI assistant for informational purposes. Errors may occur.
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Launcher Button */}
      <div className="tt-launcher-wrap">
        {!isOpen && <span className="tt-launcher-tooltip">Ask TuneTrace</span>}
        <button
          type="button"
          className="tt-launcher-btn"
          onClick={() => setIsOpen(prev => !prev)}
          aria-label={isOpen ? 'Close TuneTrace Assistant' : 'Ask TuneTrace'}
          aria-expanded={isOpen}
          title={isOpen ? 'Close chat' : 'Ask TuneTrace'}
        >
          {isOpen ? <X size={24} /> : <ChatMascotAvatar size={40} />}
        </button>
      </div>
    </div>
  );
}
