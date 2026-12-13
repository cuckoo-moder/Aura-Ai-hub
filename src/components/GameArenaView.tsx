import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  Bot,
  Crown,
  FlipVertical2,
  Gamepad2,
  Loader2,
  MessageSquarePlus,
  Monitor,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Square as StopIcon,
  Undo2,
  Volume2,
} from 'lucide-react';
import { analyzePosition, formatEvalLabel, type CandidateMove } from '../lib/chessEngine';
import type { UserWorkspace } from '../types/workspace';

interface GameArenaViewProps {
  workspace: UserWorkspace;
  speakText: (text: string) => void;
  onEnableScreenPermission: () => Promise<void>;
  onOpenLiveScreenCall: () => void;
  onAskCouncil: (prompt: string) => Promise<void>;
}

const PIECE_UNICODE: Record<'w' | 'b', Record<PieceSymbol, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const GAME_COACH_TITLES = [
  'Chess',
  'Minecraft',
  'Fortnite',
  'Roblox',
  'Call of Duty',
  'Valorant / FPS',
  'League / Strategy',
];

interface CoachCallout {
  id: string;
  time: string;
  game: string;
  headline: string;
  bestAction: string;
  dangerAlert: string;
  spokenCallout: string;
}

export const GameArenaView: React.FC<GameArenaViewProps> = ({
  workspace,
  speakText,
  onEnableScreenPermission,
  onOpenLiveScreenCall,
  onAskCouncil,
}) => {
  const [section, setSection] = useState<'chess' | 'coach'>('chess');

  // --- Chess Engine & Board State ---
  const [fen, setFen] = useState<string>(() => new Chess().fen());
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [playMode, setPlayMode] = useState<'vs_aura' | 'aura_auto' | 'copilot'>('vs_aura');
  const [playerSide, setPlayerSide] = useState<'w' | 'b'>('w');
  const [boardFlipped, setBoardFlipped] = useState(false);
  const [engineDepth, setEngineDepth] = useState<1 | 2 | 3>(2);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoSpeakMoves, setAutoSpeakMoves] = useState(false);
  const [moveLog, setMoveLog] = useState<string[]>([]);
  const [fenInput, setFenInput] = useState('');
  const [fenError, setFenError] = useState<string | null>(null);

  const game = useMemo(() => new Chess(fen), [fen]);
  const analysis = useMemo(() => analyzePosition(fen, engineDepth, 3), [fen, engineDepth]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare) return new Set<Square>();
    const moves = game.moves({ square: selectedSquare, verbose: true });
    return new Set(moves.map((m) => m.to));
  }, [game, selectedSquare]);

  const applyMoveObject = useCallback(
    (move: { from: Square; to: Square; promotion?: PieceSymbol }) => {
      const next = new Chess(fen);
      try {
        const applied = next.move(move);
        if (!applied) return false;
        setFen(next.fen());
        setLastMove({ from: applied.from, to: applied.to });
        setSelectedSquare(null);
        setMoveLog((prev) => [...prev, applied.san]);
        if (autoSpeakMoves) {
          speakText(`${applied.color === 'w' ? 'White' : 'Black'} plays ${applied.san}`);
        }
        return true;
      } catch {
        return false;
      }
    },
    [fen, autoSpeakMoves, speakText]
  );

  const handleEngineMoveNow = useCallback(() => {
    if (game.isGameOver() || !analysis.bestMove) return;
    applyMoveObject({
      from: analysis.bestMove.from,
      to: analysis.bestMove.to,
      promotion: analysis.bestMove.promotion || 'q',
    });
  }, [game, analysis.bestMove, applyMoveObject]);

  // Automatic reply in "You vs Aura"
  useEffect(() => {
    if (section !== 'chess' || playMode !== 'vs_aura' || game.isGameOver()) return;
    if (game.turn() !== playerSide) {
      const timer = window.setTimeout(() => {
        handleEngineMoveNow();
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, [section, playMode, game, playerSide, handleEngineMoveNow]);

  // Autonomous Bot-vs-Bot live play loop
  useEffect(() => {
    if (section !== 'chess' || playMode !== 'aura_auto' || !autoRunning || game.isGameOver()) {
      if (game.isGameOver() && autoRunning) {
        setAutoRunning(false);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      handleEngineMoveNow();
    }, 650);
    return () => window.clearTimeout(timer);
  }, [section, playMode, autoRunning, game, handleEngineMoveNow]);

  const handleSquareClick = (sq: Square) => {
    if (game.isGameOver()) return;
    if (playMode === 'vs_aura' && game.turn() !== playerSide) return;
    if (playMode === 'aura_auto' && autoRunning) return;

    const pieceOnSq = game.get(sq);

    if (selectedSquare && legalTargets.has(sq)) {
      applyMoveObject({ from: selectedSquare, to: sq, promotion: 'q' });
      return;
    }

    if (pieceOnSq && pieceOnSq.color === game.turn()) {
      setSelectedSquare(sq === selectedSquare ? null : sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const resetChessGame = () => {
    const fresh = new Chess();
    setFen(fresh.fen());
    setSelectedSquare(null);
    setLastMove(null);
    setMoveLog([]);
    setAutoRunning(false);
    setFenError(null);
  };

  const undoChessPly = () => {
    if (moveLog.length === 0) return;
    const replay = new Chess();
    const targetCount =
      playMode === 'vs_aura' && moveLog.length >= 2 && game.turn() === playerSide
        ? moveLog.length - 2
        : moveLog.length - 1;
    const kept = moveLog.slice(0, Math.max(0, targetCount));
    for (const san of kept) {
      replay.move(san);
    }
    setFen(replay.fen());
    setMoveLog(kept);
    setSelectedSquare(null);
    setLastMove(null);
    setAutoRunning(false);
  };

  const handleLoadFen = (e: React.FormEvent) => {
    e.preventDefault();
    setFenError(null);
    try {
      const test = new Chess(fenInput.trim());
      setFen(test.fen());
      setMoveLog([]);
      setSelectedSquare(null);
      setLastMove(null);
      setFenInput('');
    } catch {
      setFenError('Invalid FEN string.');
    }
  };

  const gameStatusText = useMemo(() => {
    if (game.isCheckmate()) {
      return `Checkmate — ${game.turn() === 'w' ? 'Black' : 'White'} wins`;
    }
    if (game.isStalemate()) return 'Draw by stalemate';
    if (game.isThreefoldRepetition()) return 'Draw by repetition';
    if (game.isInsufficientMaterial()) return 'Draw by insufficient material';
    if (game.isDraw()) return 'Draw';
    const side = game.turn() === 'w' ? 'White' : 'Black';
    return game.inCheck() ? `${side} to move (Check)` : `${side} to move`;
  }, [game]);

  const evalPercentageWhite = useMemo(() => {
    const clamped = Math.max(-1000, Math.min(1000, analysis.evalCp));
    return Math.round(50 + (clamped / 1000) * 46);
  }, [analysis.evalCp]);

  // --- Live Screen Game Coach State ---
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const [screenSharing, setScreenSharing] = useState(false);
  const [coachGame, setCoachGame] = useState<string>('Minecraft');
  const [coachQuestion, setCoachQuestion] = useState('');
  const [coachIntervalMs, setCoachIntervalMs] = useState<number>(0);
  const [coachAutoSpeak, setCoachAutoSpeak] = useState(true);
  const [coachBusy, setCoachBusy] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [callouts, setCallouts] = useState<CoachCallout[]>([]);

  const coachBusyRef = useRef(coachBusy);
  const coachAutoSpeakRef = useRef(coachAutoSpeak);
  const speakRef = useRef(speakText);

  useEffect(() => {
    coachBusyRef.current = coachBusy;
    coachAutoSpeakRef.current = coachAutoSpeak;
    speakRef.current = speakText;
  }, [coachBusy, coachAutoSpeak, speakText]);

  const stopScreenCoach = useCallback(() => {
    setCoachIntervalMs(0);
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }
    setScreenSharing(false);
  }, []);

  useEffect(() => {
    return () => {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startScreenCoach = async () => {
    setCoachError(null);
    if (!workspace.privacyScreenContext) {
      await onEnableScreenPermission();
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      setScreenSharing(true);

      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          stopScreenCoach();
        };
      }

      setTimeout(() => {
        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = stream;
          screenVideoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCoachError('Screen sharing was cancelled or unavailable.');
    }
  };

  const analyzeSharedGameFrame = useCallback(async () => {
    const vid = screenVideoRef.current;
    if (!vid || !screenSharing || vid.videoWidth === 0) return;
    setCoachBusy(true);
    setCoachError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(vid.videoWidth, 1280);
      canvas.height = Math.round((canvas.width / vid.videoWidth) * vid.videoHeight);
      canvas.getContext('2d')?.drawImage(vid, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL('image/jpeg', 0.8);

      const res = await fetch('/api/ai/game-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: jpeg,
          gameTitle: coachGame,
          question: coachQuestion,
          preferredLanguage: workspace.preferredLanguage,
        }),
      });
      const data = (await res.json()) as Partial<CoachCallout> & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Coach analysis failed.');

      const entry: CoachCallout = {
        id: `coach_${Date.now()}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        game: coachGame,
        headline: data.headline || 'Frame analyzed',
        bestAction: data.bestAction || '',
        dangerAlert: data.dangerAlert || 'None',
        spokenCallout: data.spokenCallout || data.bestAction || '',
      };

      setCallouts((prev) => [entry, ...prev.slice(0, 14)]);
      if (coachAutoSpeakRef.current && entry.spokenCallout) {
        speakRef.current(entry.spokenCallout);
      }
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : 'Unable to analyze game screen.');
    } finally {
      setCoachBusy(false);
    }
  }, [screenSharing, coachGame, coachQuestion, workspace.preferredLanguage]);

  useEffect(() => {
    if (!coachIntervalMs || !screenSharing || section !== 'coach') return;
    const id = window.setInterval(() => {
      if (!coachBusyRef.current) {
        analyzeSharedGameFrame();
      }
    }, coachIntervalMs);
    return () => window.clearInterval(id);
  }, [coachIntervalMs, screenSharing, section, analyzeSharedGameFrame]);

  const orderedRanks = boardFlipped ? [...RANKS].reverse() : RANKS;
  const orderedFiles = boardFlipped ? [...FILES].reverse() : FILES;

  return (
    <div className="space-y-6">
      {/* Top Arena Switcher */}
      <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-[var(--md-primary)]" />
            Aura Game Arena & Live Coach
          </h1>
          <p className="text-xs text-[var(--md-on-surface-muted)] mt-1">
            Play Chess with legal-move engine execution (or let Aura play moves for you), or share any PC/browser game screen for live tactical coaching.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--md-surface-tonal)]">
          <button
            onClick={() => setSection('chess')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              section === 'chess'
                ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            In-App Chess Engine
          </button>
          <button
            onClick={() => setSection('coach')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              section === 'coach'
                ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            Live Screen Game Coach
          </button>
        </div>
      </div>

      {section === 'chess' ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Interactive Chessboard */}
          <div className="lg:col-span-7 rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-sm font-semibold">
                <Crown className="w-4 h-4 text-[var(--md-primary)]" />
                <span>{gameStatusText}</span>
                <span className="text-xs font-mono tabular-nums text-[var(--md-on-surface-muted)]">
                  Eval {formatEvalLabel(analysis.evalCp)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setBoardFlipped((f) => !f)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--md-outline)] text-xs font-semibold cursor-pointer"
                >
                  <FlipVertical2 className="w-3.5 h-3.5" />
                  Flip Board
                </button>
                <button
                  onClick={undoChessPly}
                  disabled={moveLog.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--md-outline)] text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo
                </button>
                <button
                  onClick={resetChessGame}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--md-outline)] text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Game
                </button>
              </div>
            </div>

            {/* Advantage Eval Bar */}
            <div className="h-2 w-full rounded-full overflow-hidden bg-slate-800 border border-[var(--md-outline)]">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${evalPercentageWhite}%` }}
              />
            </div>

            {/* 8x8 Chessboard Grid */}
            <div className="max-w-[560px] mx-auto aspect-square w-full rounded-2xl overflow-hidden border border-[var(--md-outline)] shadow-sm grid grid-cols-8 grid-rows-8 select-none">
              {orderedRanks.map((rank, rIdx) =>
                orderedFiles.map((file, fIdx) => {
                  const sq = `${file}${rank}` as Square;
                  const piece = game.get(sq);
                  const isLight = (FILES.indexOf(file) + Number(rank)) % 2 === 1;
                  const isSelected = selectedSquare === sq;
                  const isTarget = legalTargets.has(sq);
                  const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
                  const isKingInCheck =
                    game.inCheck() && piece?.type === 'k' && piece.color === game.turn();

                  let bgClass = isLight
                    ? 'bg-[#e9edd9] dark:bg-[#6e7b68]'
                    : 'bg-[#738c6e] dark:bg-[#414f3f]';

                  if (isLast) {
                    bgClass = isLight
                      ? 'bg-amber-200/90 dark:bg-amber-700/70'
                      : 'bg-amber-400/80 dark:bg-amber-600/80';
                  }
                  if (isSelected) {
                    bgClass = 'bg-emerald-400/85 dark:bg-emerald-500/80';
                  }
                  if (isKingInCheck) {
                    bgClass = 'bg-red-500/85';
                  }

                  return (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => handleSquareClick(sq)}
                      aria-label={`Square ${sq}${piece ? ` ${piece.color} ${piece.type}` : ''}`}
                      className={`relative flex items-center justify-center cursor-pointer transition-colors ${bgClass}`}
                    >
                      {fIdx === 0 && (
                        <span className="absolute top-0.5 left-1 text-[10px] font-mono opacity-60 text-slate-900 dark:text-slate-100">
                          {rank}
                        </span>
                      )}
                      {rIdx === 7 && (
                        <span className="absolute bottom-0.5 right-1 text-[10px] font-mono opacity-60 text-slate-900 dark:text-slate-100">
                          {file}
                        </span>
                      )}

                      {piece && (
                        <span
                          className={`text-3xl sm:text-4xl leading-none drop-shadow-sm ${
                            piece.color === 'w'
                              ? 'text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.65)]'
                              : 'text-slate-950 [text-shadow:0_1px_1px_rgba(255,255,255,0.25)]'
                          }`}
                        >
                          {PIECE_UNICODE[piece.color][piece.type]}
                        </span>
                      )}

                      {isTarget && !piece && (
                        <span className="w-3.5 h-3.5 rounded-full bg-slate-900/35" />
                      )}
                      {isTarget && piece && (
                        <span className="absolute inset-1 rounded-full border-2 border-slate-900/50 pointer-events-none" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Engine Modes, "Play For Me", Top Lines & Notation */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold">Engine Control</h2>
                <button
                  onClick={() => setAutoSpeakMoves((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    autoSpeakMoves
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'border border-[var(--md-outline)]'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {autoSpeakMoves ? 'Voice Moves: ON' : 'Voice Moves: OFF'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 bg-[var(--md-surface-tonal)] p-1 rounded-2xl">
                {([
                  ['vs_aura', 'You vs Aura'],
                  ['aura_auto', 'Aura Auto-Play'],
                  ['copilot', 'Co-Pilot Board'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => {
                      setPlayMode(id);
                      if (id !== 'aura_auto') setAutoRunning(false);
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      playMode === id
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'text-[var(--md-on-surface-muted)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[var(--md-on-surface-muted)] mb-1">
                    Engine Strength
                  </label>
                  <select
                    value={engineDepth}
                    onChange={(e) => setEngineDepth(Number(e.target.value) as 1 | 2 | 3)}
                    className="w-full px-3 py-2 rounded-xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-semibold"
                  >
                    <option value={1}>Casual (Depth 1)</option>
                    <option value={2}>Club Tactical (Depth 2)</option>
                    <option value={3}>Master Search (Depth 3)</option>
                  </select>
                </div>

                {playMode === 'vs_aura' && (
                  <div>
                    <label className="block text-xs text-[var(--md-on-surface-muted)] mb-1">
                      Your Pieces
                    </label>
                    <select
                      value={playerSide}
                      onChange={(e) => {
                        const s = e.target.value as 'w' | 'b';
                        setPlayerSide(s);
                        setBoardFlipped(s === 'b');
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-semibold"
                    >
                      <option value="w">Play White</option>
                      <option value="b">Play Black</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {playMode === 'aura_auto' ? (
                  <button
                    onClick={() => setAutoRunning((r) => !r)}
                    disabled={game.isGameOver()}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                  >
                    {autoRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {autoRunning ? 'Pause Auto-Play' : 'Watch Aura Play Live'}
                  </button>
                ) : (
                  <button
                    onClick={handleEngineMoveNow}
                    disabled={game.isGameOver()}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-bold cursor-pointer disabled:opacity-40"
                  >
                    <Bot className="w-4 h-4" />
                    Play Best Move For Me
                  </button>
                )}

                <button
                  onClick={() =>
                    onAskCouncil(
                      `Analyze this exact Chess FEN position and explain the best strategic plan for ${
                        game.turn() === 'w' ? 'White' : 'Black'
                      }:\nFEN: ${fen}\nTop engine moves: ${analysis.candidates
                        .map((c) => `${c.san} (${formatEvalLabel(c.scoreCp)})`)
                        .join(', ')}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--md-outline)] text-xs font-semibold cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  Ask Council
                </button>
              </div>
            </div>

            {/* Legal Candidate Moves */}
            <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--md-primary)]" />
                  Top Legal Engine Moves
                </h3>
                {analysis.bestMove && (
                  <button
                    onClick={() =>
                      speakText(
                        `Best move is ${analysis.bestMove?.san}, evaluation ${formatEvalLabel(
                          analysis.bestMove?.scoreCp || 0
                        )}`
                      )
                    }
                    className="text-xs font-semibold text-[var(--md-primary)] hover:underline cursor-pointer"
                  >
                    Speak Hint
                  </button>
                )}
              </div>

              {analysis.candidates.length === 0 ? (
                <p className="text-xs text-[var(--md-on-surface-muted)]">Game finished.</p>
              ) : (
                <div className="space-y-2">
                  {analysis.candidates.map((cand: CandidateMove, idx) => (
                    <div
                      key={`${cand.san}_${idx}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[var(--md-surface-tonal)] text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[var(--md-on-surface-muted)]">
                          {idx + 1}.
                        </span>
                        <span className="font-mono font-bold text-sm">{cand.san}</span>
                        <span className="text-[var(--md-on-surface-muted)]">
                          ({cand.from} to {cand.to})
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono tabular-nums font-semibold">
                          {formatEvalLabel(cand.scoreCp)}
                        </span>
                        <button
                          onClick={() =>
                            applyMoveObject({
                              from: cand.from,
                              to: cand.to,
                              promotion: cand.promotion || 'q',
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-[var(--md-primary)] text-[var(--md-on-primary)] font-semibold cursor-pointer"
                        >
                          Play
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Move History & FEN Import */}
            <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold">Move List & Custom FEN</h3>
              <div className="max-h-28 overflow-y-auto text-xs font-mono bg-[var(--md-surface-tonal)] rounded-xl p-3 leading-relaxed">
                {moveLog.length === 0
                  ? 'No moves played yet.'
                  : moveLog.reduce<string[]>((acc, san, i) => {
                      if (i % 2 === 0) {
                        acc.push(`${Math.floor(i / 2) + 1}. ${san}`);
                      } else {
                        acc[acc.length - 1] += ` ${san}`;
                      }
                      return acc;
                    }, []).join('  ')}
              </div>

              <form onSubmit={handleLoadFen} className="flex gap-2">
                <input
                  type="text"
                  value={fenInput}
                  onChange={(e) => setFenInput(e.target.value)}
                  placeholder="Paste FEN position to analyze or play..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl border border-[var(--md-outline)] text-xs font-semibold cursor-pointer"
                >
                  Load
                </button>
              </form>
              {fenError && <p className="text-xs text-amber-500">{fenError}</p>}
            </div>
          </div>
        </div>
      ) : (
        /* Live Screen Game Coach View */
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold">Live Screen Game Coach</h2>
                <p className="text-xs text-[var(--md-on-surface-muted)]">
                  Share Minecraft, Fortnite, Roblox, Call of Duty, or Chess for real-time callouts while you play.
                </p>
              </div>
              <button
                onClick={onOpenLiveScreenCall}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" />
                Live Voice + Screen Call
              </button>
            </div>

            <div className="aspect-video rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] overflow-hidden flex items-center justify-center">
              {screenSharing ? (
                <video
                  ref={screenVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-6 max-w-sm space-y-2">
                  <Monitor className="w-10 h-10 mx-auto text-[var(--md-primary)]" />
                  <p className="text-sm font-semibold">Select a Game Window to Coach</p>
                  <p className="text-xs text-[var(--md-on-surface-muted)]">
                    Browser security keeps your mouse and keyboard in your control while Aura reads the screen live and speaks callouts.
                  </p>
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[var(--md-on-surface-muted)] mb-1">
                  Active Game
                </label>
                <select
                  value={coachGame}
                  onChange={(e) => setCoachGame(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-semibold"
                >
                  {GAME_COACH_TITLES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-muted)] mb-1">
                  Auto-Coach Cadence
                </label>
                <select
                  value={coachIntervalMs}
                  onChange={(e) => setCoachIntervalMs(Number(e.target.value))}
                  disabled={!screenSharing}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-semibold disabled:opacity-50"
                >
                  <option value={0}>Manual Only</option>
                  <option value={3000}>Every 3s</option>
                  <option value={5000}>Every 5s</option>
                  <option value={8000}>Every 8s</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  onClick={() => setCoachAutoSpeak((v) => !v)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    coachAutoSpeak
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'border border-[var(--md-outline)]'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {coachAutoSpeak ? 'Voice Callouts: ON' : 'Voice Callouts: OFF'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!screenSharing ? (
                <button
                  onClick={startScreenCoach}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-bold cursor-pointer"
                >
                  <Monitor className="w-4 h-4" />
                  Share Game Screen
                </button>
              ) : (
                <>
                  <button
                    onClick={analyzeSharedGameFrame}
                    disabled={coachBusy}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {coachBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    Analyze Frame Now
                  </button>
                  <button
                    onClick={stopScreenCoach}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--md-outline)] text-xs font-semibold cursor-pointer"
                  >
                    <StopIcon className="w-3.5 h-3.5" />
                    Stop Sharing
                  </button>
                </>
              )}
            </div>

            <input
              type="text"
              value={coachQuestion}
              onChange={(e) => setCoachQuestion(e.target.value)}
              placeholder="Optional focus (e.g. 'Should I rotate now?' or 'What is my best Chess move?')..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs focus:outline-none"
            />

            {coachError && <p className="text-xs text-amber-500">{coachError}</p>}
          </div>

          {/* Right: Live Tactical Feed */}
          <div className="lg:col-span-5 rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 space-y-4 min-h-[420px] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--md-outline)]">
              <h3 className="font-display text-base font-bold">Live Tactical Feed</h3>
              {callouts.length > 0 && (
                <button
                  onClick={() => speakText(callouts[0].spokenCallout)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-primary)] hover:underline cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Repeat Callout
                </button>
              )}
            </div>

            {callouts.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center text-xs text-[var(--md-on-surface-muted)] px-6">
                Share a game window and click Analyze Frame Now (or turn on Auto-Coach) to get live voice and visual callouts.
              </div>
            ) : (
              <div className="flex-1 space-y-3 overflow-y-auto max-h-[520px] pr-1">
                {callouts.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-[var(--md-surface-tonal)] p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between text-[var(--md-on-surface-muted)]">
                      <span>{c.game}</span>
                      <span className="font-mono tabular-nums">{c.time}</span>
                    </div>
                    <p className="font-semibold text-sm">{c.headline}</p>
                    <p className="leading-relaxed">{c.bestAction}</p>
                    {c.dangerAlert && c.dangerAlert !== 'None' && (
                      <p className="text-amber-600 dark:text-amber-400 font-medium">
                        Alert: {c.dangerAlert}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
