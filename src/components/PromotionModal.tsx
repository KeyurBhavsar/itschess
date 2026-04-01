import type { Square } from 'chess.js'

interface PromotionModalProps {
  color: 'w' | 'b'
  from: Square
  to: Square
  onSelect: (piece: string) => void
  onCancel: () => void
}

const PIECES = [
  { type: 'q', label: 'Queen', symbol: '♛' },
  { type: 'r', label: 'Rook', symbol: '♜' },
  { type: 'b', label: 'Bishop', symbol: '♝' },
  { type: 'n', label: 'Knight', symbol: '♞' },
]

export default function PromotionModal({ color, onSelect, onCancel }: PromotionModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.7)', touchAction: 'none' }}
    >
      <div
        className="rounded-xl p-5 sm:p-6 shadow-2xl w-full max-w-xs sm:max-w-sm"
        style={{ backgroundColor: '#1e293b', border: '2px solid #4a6741' }}
      >
        <h3 className="text-white text-lg font-bold mb-4 text-center">Promote Pawn</h3>
        <div className="flex gap-2 sm:gap-3 justify-center">
          {PIECES.map((piece) => (
            <button
              key={piece.type}
              onClick={() => onSelect(piece.type)}
              className="flex flex-col items-center gap-1 p-2 sm:p-3 rounded-lg hover:opacity-80 transition-opacity flex-1"
              style={{ backgroundColor: '#2d3f55', border: '1px solid #4a6741', minHeight: 70 }}
            >
              <span
                style={{
                  fontSize: 'clamp(32px, 10vw, 48px)',
                  color: color === 'w' ? '#ffffff' : '#1a1a2e',
                  WebkitTextStroke: color === 'w' ? '1.5px #333' : '0.5px rgba(255,255,255,0.3)',
                  filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.5))',
                  lineHeight: 1,
                }}
              >
                {piece.symbol}
              </span>
              <span className="text-xs text-slate-300">{piece.label}</span>
            </button>
          ))}
        </div>
        <button
          onClick={onCancel}
          className="mt-4 w-full py-2 text-sm text-slate-400 hover:text-slate-200 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
