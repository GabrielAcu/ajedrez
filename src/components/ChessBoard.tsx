"use client";

import React, { useMemo, useState } from "react";
import { Chess, Color, PieceSymbol, Square } from "chess.js";
import { ChessPiece } from "./ChessPieces";

export interface ChessBoardProps {
  fen: string;
  orientation?: Color;
  interactive?: boolean;
  allowedColor?: Color | "both";
  lastMove?: { from: Square; to: Square } | null;
  dangerSquare?: Square | null;
  hintSquares?: { from?: Square; to?: Square } | null;
  edgeToEdge?: boolean;
  onMove: (from: Square, to: Square, promotion?: PieceSymbol) => void;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;

export function ChessBoard({
  fen,
  orientation = "w",
  interactive = true,
  allowedColor = "both",
  lastMove = null,
  dangerSquare = null,
  hintSquares = null,
  edgeToEdge = false,
  onMove,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: Color;
  } | null>(null);

  const game = useMemo(() => new Chess(fen), [fen]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare) return new Map<Square, boolean>();
    const moves = game.moves({ square: selectedSquare, verbose: true });
    const map = new Map<Square, boolean>();
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [game, selectedSquare]);

  // Find king in check
  const checkedKingSquare = useMemo(() => {
    if (!game.inCheck()) return null;
    const turn = game.turn();
    const board = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === "k" && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}` as Square;
        }
      }
    }
    return null;
  }, [game]);

  const displayedRanks = orientation === "w" ? RANKS : [...RANKS].reverse();
  const displayedFiles = orientation === "w" ? FILES : [...FILES].reverse();

  function handleSquareClick(sq: Square) {
    if (!interactive) return;

    const turn = game.turn();
    if (allowedColor !== "both" && turn !== allowedColor) return;

    const piece = game.get(sq);

    // If a piece is already selected and user taps a legal target square -> move!
    if (selectedSquare && legalTargets.has(sq)) {
      const movingPiece = game.get(selectedSquare);
      const isPromotion =
        movingPiece?.type === "p" &&
        ((movingPiece.color === "w" && sq[1] === "8") ||
          (movingPiece.color === "b" && sq[1] === "1"));

      if (isPromotion && movingPiece) {
        setPendingPromotion({ from: selectedSquare, to: sq, color: movingPiece.color });
        return;
      }

      onMove(selectedSquare, sq);
      setSelectedSquare(null);
      return;
    }

    // Select own piece
    if (piece && piece.color === turn) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
      } else {
        setSelectedSquare(sq);
      }
    } else {
      setSelectedSquare(null);
    }
  }

  function handleSelectPromotion(promo: PieceSymbol) {
    if (!pendingPromotion) return;
    onMove(pendingPromotion.from, pendingPromotion.to, promo);
    setPendingPromotion(null);
    setSelectedSquare(null);
  }

  return (
    <div
      className={`relative w-full mx-auto select-none touch-manipulation ${
        edgeToEdge ? "max-w-[520px]" : "max-w-[440px]"
      }`}
    >
      <div
        className={`grid grid-cols-8 aspect-square w-full overflow-hidden shadow-2xl ${
          edgeToEdge ? "rounded-none sm:rounded-xl" : "rounded-xl border-2 border-slate-700/80"
        }`}
      >
        {displayedRanks.map((rank, rIdx) =>
          displayedFiles.map((file, fIdx) => {
            const sq = `${file}${rank}` as Square;
            const piece = game.get(sq);
            const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0;
            const isSelected = selectedSquare === sq;
            const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
            const isDanger = dangerSquare === sq;
            const isHint = hintSquares?.from === sq || hintSquares?.to === sq;
            const isCheckedKing = checkedKingSquare === sq;
            const isLegalTarget = legalTargets.has(sq);
            const isCaptureTarget = legalTargets.get(sq) === true;

            let bgClass = isLight ? "bg-[#ebecd0]" : "bg-[#739552]";
            if (isSelected) {
              bgClass = "bg-amber-300";
            } else if (isLastMove) {
              bgClass = isLight ? "bg-[#f5f682]" : "bg-[#b9ca43]";
            } else if (isHint) {
              bgClass = "bg-sky-400/90";
            }

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareClick(sq)}
                className={`relative flex items-center justify-center aspect-square p-0.5 transition-colors duration-75 ${bgClass} ${
                  isCheckedKing ? "ring-4 ring-inset ring-red-500 bg-red-400/80" : ""
                } ${isDanger ? "ring-4 ring-inset ring-rose-500 animate-pulse" : ""}`}
                aria-label={`Casilla ${sq}`}
              >
                {/* Rank label on leftmost column */}
                {fIdx === 0 && (
                  <span
                    className={`absolute top-0.5 left-1 text-[10px] font-bold leading-none pointer-events-none ${
                      isLight ? "text-[#739552]" : "text-[#ebecd0]"
                    }`}
                  >
                    {rank}
                  </span>
                )}
                {/* File label on bottom row */}
                {rIdx === 7 && (
                  <span
                    className={`absolute bottom-0.5 right-1 text-[10px] font-bold leading-none pointer-events-none ${
                      isLight ? "text-[#739552]" : "text-[#ebecd0]"
                    }`}
                  >
                    {file}
                  </span>
                )}

                {/* Piece */}
                {piece && (
                  <div className="w-[88%] h-[88%] drop-shadow-sm pointer-events-none">
                    <ChessPiece type={piece.type} color={piece.color} />
                  </div>
                )}

                {/* Legal move indicator */}
                {isLegalTarget && !isCaptureTarget && (
                  <span className="w-3.5 h-3.5 rounded-full bg-slate-900/30 pointer-events-none" />
                )}
                {isLegalTarget && isCaptureTarget && (
                  <span className="absolute inset-1 rounded-full border-[4px] border-slate-900/35 pointer-events-none" />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Promotion Modal */}
      {pendingPromotion && (
        <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs rounded-xl flex flex-col items-center justify-center p-4 z-20">
          <p className="text-white font-bold text-base mb-3">
            ¡Coronaste un peón! Elegí pieza:
          </p>
          <div className="flex gap-3">
            {(["q", "r", "b", "n"] as PieceSymbol[]).map((promo) => (
              <button
                key={promo}
                type="button"
                onClick={() => handleSelectPromotion(promo)}
                className="w-16 h-16 bg-slate-800 hover:bg-emerald-600 active:scale-95 rounded-xl p-2 border border-slate-600 transition"
              >
                <ChessPiece type={promo} color={pendingPromotion.color} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPendingPromotion(null)}
            className="mt-4 text-xs text-slate-300 underline"
          >
            Cancelar
          </button>
        </div>
      )}
    </div>
  );
}
