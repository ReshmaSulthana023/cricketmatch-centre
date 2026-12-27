'use client';

import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/services/api';
import { Bot, Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';

interface AskMatchProps {
  matchId: string;
}

interface SpeechRecognitionResultLike {
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const SUGGESTIONS = [
  'Top scorer?',
  'Current run rate?',
  'Wickets fallen?',
  'Last over summary?',
  'How many sixes?',
];

export function AskMatch({ matchId }: AskMatchProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [history, setHistory] = useState<Array<{ q: string; a: string }>>([]);
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setVoiceSupported(getSpeechRecognition() !== null);
    setTtsSupported('speechSynthesis' in window);
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakAnswer = (text: string, idx = 0) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-IN';
    utter.rate = 1;
    utter.onend = () => setSpeakingIdx(null);
    utter.onerror = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utter);
  };

  const stopSpeaking = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeakingIdx(null);
  };

  const ask = async (qText: string, fromVoice = false) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ answer: string }>(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      setHistory((prev) => [{ q: trimmed, a: res.answer }, ...prev]);
      setQuestion('');
      if ((fromVoice || autoSpeak) && 'speechSynthesis' in window) {
        speakAnswer(res.answer, 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get answer');
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognition();
    if (!Ctor) {
      setError('Microphone voice input is supported in Chrome, Edge, or Safari over HTTPS/localhost.');
      return;
    }

    setError('');
    const recognition = new Ctor();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = '';

    recognition.onresult = (event) => {
      const lastIdx = event.results.length - 1;
      const result = event.results[lastIdx] as SpeechRecognitionResultLike & { isFinal?: boolean };
      const transcript = result?.[0]?.transcript?.trim() || '';
      if (transcript) {
        setQuestion(transcript);
        if (result.isFinal !== false) {
          finalTranscript = transcript;
        }
      }
    };

    recognition.onerror = (event) => {
      setError(`Voice input error: ${event.error}`);
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      if (finalTranscript) {
        void ask(finalTranscript, true);
      }
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  return (
    <section
      aria-label="Ask the Match AI Assistant"
      className="rounded-2xl border border-slate-800 bg-navy-900 p-5 shadow-lg"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-cricket-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-white">ASK THE MATCH</h2>
        </div>
        <div className="flex items-center gap-2">
          {ttsSupported && (
            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
              aria-pressed={autoSpeak}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                autoSpeak
                  ? 'border-cricket-500/40 bg-cricket-500/15 text-cricket-300'
                  : 'border-slate-700 bg-slate-800 text-slate-400'
              }`}
            >
              {autoSpeak ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              {autoSpeak ? 'Voice Reply ON' : 'Voice Reply OFF'}
            </button>
          )}
          <span className="text-[11px] text-slate-400">
            {voiceSupported ? 'Grounded AI • Mic ready' : 'Grounded AI'}
          </span>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Suggested questions">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            disabled={loading}
            className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-cricket-500/50 hover:text-white disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={listening ? 'Listening... speak your question' : 'Ask anything about the ongoing match...'}
          aria-label="Ask a question about the match"
          disabled={loading}
          className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cricket-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={toggleVoice}
          disabled={loading}
          aria-label={listening ? 'Stop microphone' : 'Speak your question'}
          aria-pressed={listening}
          title={
            voiceSupported
              ? listening
                ? 'Stop listening'
                : 'Tap microphone and speak your question'
              : 'Microphone input requires Chrome/Edge/Safari'
          }
          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
            listening
              ? 'border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse'
              : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-cricket-500/60 hover:text-white'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          <span className="hidden sm:inline">{listening ? 'Stop' : 'Speak'}</span>
        </button>
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Send question"
          className="flex items-center justify-center rounded-xl bg-cricket-500 px-3.5 py-2 text-navy-950 transition hover:bg-cricket-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 text-xs text-rose-400">
          {error}
        </p>
      )}

      {loading && (
        <p role="status" className="mt-2 text-xs text-slate-400">
          Checking verified match data...
        </p>
      )}

      {history.length > 0 && (
        <div className="mt-4 max-h-96 space-y-3 overflow-y-auto pr-1" aria-live="polite">
          {history.map((item, idx) => (
            <div key={idx} className="rounded-xl border border-slate-800/80 bg-slate-950/80 p-4 text-xs sm:text-sm">
              <div className="font-semibold text-slate-200">Q: {item.q}</div>
              <div className="mt-2 flex items-start justify-between gap-3">
                <p className="whitespace-pre-line leading-relaxed text-cricket-300">{item.a}</p>
                {ttsSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      speakingIdx === idx ? stopSpeaking() : speakAnswer(item.a, idx)
                    }
                    aria-label={speakingIdx === idx ? 'Stop reading aloud' : 'Read answer aloud'}
                    title={speakingIdx === idx ? 'Stop speaking' : 'Speak answer'}
                    className={`shrink-0 rounded-lg border p-1.5 transition ${
                      speakingIdx === idx
                        ? 'border-cricket-500/50 bg-cricket-500/15 text-cricket-300'
                        : 'border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {speakingIdx === idx ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
