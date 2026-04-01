import type { Chess, Square } from 'chess.js'
import { useState, useCallback, useRef, useEffect } from 'react'

const PIECE_SYMBOL: Record<string, string> = {
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
}

const LIGHT_SQ = '#eeeed2'
const DARK_SQ = '#769656'
const SELECTED_OVERLAY = 'rgba(255, 215, 0, 0.55)'
const LAST_MOVE_OVERLAY = 'rgba(171, 162, 58, 0.45)'
const CHECK_OVERLAY = 'rgba(220, 50, 50, 0.6)'

const LABEL_WIDTH = 20

interface ChessBoardProps {
  chess: Chess
  playerColor: 'w' | 'b' | null
  disabled: boolean
  lastMoveFrom: string | null
  lastMoveTo: string | null
  onMove: (from: Square, to: Square) => void
  onPromotionNeeded: (from: Square, to: Square) => void
}

function getSquareName(row: number, col: number, flipped: boolean): Square {
  const fileIdx = flipped ? 7 - col : col
  const rankIdx = flipped ? row : 7 - row
  return (String.fromCharCode(97 + fileIdx) + (rankIdx + 1)) as Square
}

function getFileLabel(col: number, flipped: boolean): string {
  return String.fromCharCode(97 + (flipped ? 7 - col : col))
}

function getRankLabel(row: number, flipped: boolean): string {
  return String(flipped ? row + 1 : 8 - row)
}

export default function ChessBoard({
  chess,
  playerColor,
  disabled,
  lastMoveFrom,
  lastMoveTo,
  onMove,
  onPromotionNeeded,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null)
  const [validMoves, setValidMoves] = useState<Square[]>([])
  const containerRef = useRef<HTMLDivElement>(null)
  const [squareSize, setSquareSize] = useState(64)

  const flipped = playerColor === 'b'
  const board = chess.board()
  const turn = chess.turn()

  // Dynamically compute square size from container width
  useEffect(() => {
    function updateSize() {
      if (containerRef.current) {
        const containerWidth = containerRef.current.clientWidth
        const availableForBoard = containerWidth - LABEL_WIDTH
        const size = Math.floor(availableForBoard / 8)
        // Cap at 64px on larger screens, minimum 32px
        setSquareSize(Math.max(32, Math.min(size, 64)))
      }
    }
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  const inCheck = chess.isCheck()
  const kingSquare: Square | null = (() => {
    if (!inCheck) return null
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c]
        if (piece && piece.type === 'k' && piece.color === turn) {
          return (String.fromCharCode(97 + c) + (8 - r)) as Square
        }
      }
    }
    return null
  })()

  const handleSquareClick = useCallback(
    (square: Square) => {
      if (disabled) return

      const piece = chess.get(square)

      if (selectedSquare) {
        if (validMoves.includes(square)) {
          // Check if pawn promotion
          const movingPiece = chess.get(selectedSquare)
          const isPromotion =
            movingPiece?.type === 'p' &&
            ((movingPiece.color === 'w' && square[1] === '8') ||
              (movingPiece.color === 'b' && square[1] === '1'))

          if (isPromotion) {
            onPromotionNeeded(selectedSquare, square)
          } else {
            onMove(selectedSquare, square)
          }
          setSelectedSquare(null)
          setValidMoves([])
        } else if (piece && piece.color === turn && piece.color === (playerColor ?? turn)) {
          // Select different piece
          const moves = chess.moves({ square, verbose: true }).map((m) => m.to as Square)
          setSelectedSquare(square)
          setValidMoves(moves)
        } else {
          setSelectedSquare(null)
          setValidMoves([])
        }
      } else {
        if (piece && piece.color === turn && piece.color === (playerColor ?? turn)) {
          const moves = chess.moves({ square, verbose: true }).map((m) => m.to as Square)
          setSelectedSquare(square)
          setValidMoves(moves)
        }
      }
    },
    [chess, disabled, selectedSquare, validMoves, turn, playerColor, onMove, onPromotionNeeded],
  )

  const boardPx = squareSize * 8
  const pieceFont = Math.floor(squareSize * 0.7)
  const dotSize = Math.floor(squareSize * 0.3)
  const captureRing = Math.max(2, Math.floor(squareSize * 0.06))

  return (
    <div
      ref={containerRef}
      className="select-none w-full"
      style={{ fontFamily: 'system-ui, sans-serif', maxWidth: LABEL_WIDTH + 64 * 8, touchAction: 'manipulation' }}
    >
      {/* Board + rank labels */}
      <div className="flex">
        {/* Rank labels */}
        <div className="flex flex-col" style={{ width: LABEL_WIDTH }}>
          {Array.from({ length: 8 }, (_, row) => (
            <div
              key={row}
              style={{ height: squareSize, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              className="text-xs font-semibold text-slate-400"
            >
              {getRankLabel(row, flipped)}
            </div>
          ))}
        </div>

        {/* Board grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(8, ${squareSize}px)`,
            gridTemplateRows: `repeat(8, ${squareSize}px)`,
            border: '2px solid #5a6e3a',
            borderRadius: 4,
            overflow: 'hidden',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            width: boardPx,
          }}
        >
          {Array.from({ length: 8 }, (_, row) =>
            Array.from({ length: 8 }, (_, col) => {
              const square = getSquareName(row, col, flipped)
              const isLight = (row + col) % 2 === 0
              const piece = chess.get(square)
              const isSelected = selectedSquare === square
              const isLastFrom = lastMoveFrom === square
              const isLastTo = lastMoveTo === square
              const isValidMove = validMoves.includes(square)
              const isKingInCheck = kingSquare === square

              const baseBg = isLight ? LIGHT_SQ : DARK_SQ

              let overlay = 'transparent'
              if (isKingInCheck) overlay = CHECK_OVERLAY
              else if (isSelected) overlay = SELECTED_OVERLAY
              else if (isLastFrom || isLastTo) overlay = LAST_MOVE_OVERLAY

              return (
                <div
                  key={square}
                  onClick={() => handleSquareClick(square)}
                  style={{
                    width: squareSize,
                    height: squareSize,
                    backgroundColor: baseBg,
                    position: 'relative',
                    cursor:
                      piece?.color === (playerColor ?? turn) && piece.color === turn && !disabled
                        ? 'pointer'
                        : isValidMove
                          ? 'pointer'
                          : 'default',
                    transition: 'background-color 0.1s',
                  }}
                >
                  {/* Highlight overlay */}
                  {overlay !== 'transparent' && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: overlay,
                        pointerEvents: 'none',
                      }}
                    />
                  )}

                  {/* Valid move indicator */}
                  {isValidMove && !piece && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        pointerEvents: 'none',
                      }}
                    >
                      <div
                        style={{
                          width: dotSize,
                          height: dotSize,
                          borderRadius: '50%',
                          backgroundColor: 'rgba(0,0,0,0.2)',
                        }}
                      />
                    </div>
                  )}

                  {/* Valid capture indicator */}
                  {isValidMove && piece && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 0,
                        border: `${captureRing}px solid rgba(0,0,0,0.25)`,
                        pointerEvents: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  )}

                  {/* Piece */}
                  {piece && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: pieceFont,
                        lineHeight: 1,
                        color: piece.color === 'w' ? '#ffffff' : '#1a1a2e',
                        WebkitTextStroke:
                          piece.color === 'w' ? '1.5px #333' : '0.5px rgba(255,255,255,0.3)',
                        filter:
                          piece.color === 'w'
                            ? 'drop-shadow(0 2px 3px rgba(0,0,0,0.6))'
                            : 'drop-shadow(0 2px 2px rgba(0,0,0,0.4))',
                        transform: isSelected ? 'scale(1.15)' : 'scale(1)',
                        transition: 'transform 0.1s ease',
                        zIndex: 1,
                        userSelect: 'none',
                      }}
                    >
                      {PIECE_SYMBOL[piece.type]}
                    </div>
                  )}
                </div>
              )
            }),
          )}
        </div>
      </div>

      {/* File labels */}
      <div className="flex" style={{ paddingLeft: LABEL_WIDTH }}>
        {Array.from({ length: 8 }, (_, col) => (
          <div
            key={col}
            style={{ width: squareSize, textAlign: 'center' }}
            className="text-xs font-semibold text-slate-400 mt-1"
          >
            {getFileLabel(col, flipped)}
          </div>
        ))}
      </div>
    </div>
  )
}
