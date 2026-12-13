import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';

export interface CandidateMove {
  san: string;
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  scoreCp: number;
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

function getPstBonus(type: PieceSymbol, r: number, c: number, color: 'w' | 'b'): number {
  const row = color === 'w' ? r : 7 - r;
  switch (type) {
    case 'p':
      return PAWN_PST[row][c];
    case 'n':
      return KNIGHT_PST[row][c];
    case 'b':
      return BISHOP_PST[row][c];
    case 'r':
      return ROOK_PST[row][c];
    case 'q':
      return QUEEN_PST[row][c];
    case 'k':
      return KING_PST[row][c];
  }
}

export function evaluateBoard(game: Chess): number {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? -99999 : 99999;
  }
  if (game.isDraw()) return 0;

  const board = game.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const val = PIECE_VALUES[piece.type] + getPstBonus(piece.type, r, c, piece.color);
      score += piece.color === 'w' ? val : -val;
    }
  }

  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_VALUES[a.captured] * 10 - PIECE_VALUES[a.piece] : 0) +
      (a.promotion ? 800 : 0) +
      (a.san.includes('+') ? 60 : 0);
    const scoreB =
      (b.captured ? PIECE_VALUES[b.captured] * 10 - PIECE_VALUES[b.piece] : 0) +
      (b.promotion ? 800 : 0) +
      (b.san.includes('+') ? 60 : 0);
    return scoreB - scoreA;
  });
}

function alphabeta(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  if (depth === 0 || game.isGameOver()) {
    const evalScore = evaluateBoard(game);
    // Prefer faster checkmates
    if (evalScore > 90000) return evalScore + depth * 10;
    if (evalScore < -90000) return evalScore - depth * 10;
    return evalScore;
  }

  const moves = orderMoves(game.moves({ verbose: true }));
  if (maximizingWhite) {
    let best = -Infinity;
    for (const move of moves) {
      game.move(move);
      const val = alphabeta(game, depth - 1, alpha, beta, false);
      game.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      game.move(move);
      const val = alphabeta(game, depth - 1, alpha, beta, true);
      game.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function analyzePosition(
  fen: string,
  depth = 2,
  maxCandidates = 3
): { bestMove: CandidateMove | null; candidates: CandidateMove[]; evalCp: number } {
  const game = new Chess(fen);
  const legalMoves = orderMoves(game.moves({ verbose: true }));
  if (legalMoves.length === 0) {
    return { bestMove: null, candidates: [], evalCp: evaluateBoard(game) };
  }

  const maximizingWhite = game.turn() === 'w';
  const scored: CandidateMove[] = [];

  for (const move of legalMoves) {
    game.move(move);
    const score = alphabeta(game, Math.max(0, depth - 1), -Infinity, Infinity, !maximizingWhite);
    game.undo();
    scored.push({
      san: move.san,
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      scoreCp: score,
    });
  }

  scored.sort((a, b) => (maximizingWhite ? b.scoreCp - a.scoreCp : a.scoreCp - b.scoreCp));

  return {
    bestMove: scored[0] || null,
    candidates: scored.slice(0, maxCandidates),
    evalCp: scored[0]?.scoreCp ?? evaluateBoard(game),
  };
}

export function formatEvalLabel(scoreCp: number): string {
  if (Math.abs(scoreCp) > 90000) {
    return scoreCp > 0 ? '+Mate' : '-Mate';
  }
  const pawns = (scoreCp / 100).toFixed(1);
  return scoreCp >= 0 ? `+${pawns}` : pawns;
}
