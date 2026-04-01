'use client'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState, useEffect, useRef, useCallback } from 'react'
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import ChessBoard from '@/components/ChessBoard'
import PromotionModal from '@/components/PromotionModal'
import type { GameState } from '@/lib/chess-types'

export const Route = createFileRoute('/game/$gameId')({
  component: GamePage,
})

const PIECE_NAMES: Record<string, string> = {
  p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚',
}

function getOrCreatePlayerId(): string {
  let id = localStorage.getItem('chess-player-id')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('chess-player-id', id)
  }
  return id
}

function GamePage() {
  const { gameId } = Route.useParams()
  const navigate = useNavigate()

  const [gameState, setGameState] = useState<GameState | null>(null)
  const [chess] = useState(() => new Chess())
  const [playerColor, setPlayerColor] = useState<'w' | 'b' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [promotionPending, setPromotionPending] = useState<{ from: Square; to: Square } | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const lastFenRef = useRef<string>('')

  const applyGameState = useCallback(
    (state: GameState) => {
      if (state.fen !== lastFenRef.current) {
        chess.load(state.fen)
        lastFenRef.current = state.fen
      }
      setGameState(state)
    },
    [chess],
  )

  // Join game on mount
  useEffect(() => {
    const playerId = getOrCreatePlayerId()

    async function join() {
      try {
        const res = await fetch(`/api/chess/${gameId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'join', playerId }),
        })
        if (!res.ok) {
          setError('Game not found')
          setLoading(false)
          return
        }
        const data = await res.json() as { color: 'w' | 'b' | null; gameState: GameState }
        setPlayerColor(data.color)
        applyGameState(data.gameState)
        setLoading(false)
      } catch {
        setError('Failed to connect to game')
        setLoading(false)
      }
    }

    join()
  }, [gameId, applyGameState])

  // Poll for updates
  useEffect(() => {
    if (loading) return

    async function poll() {
      try {
        const res = await fetch(`/api/chess/${gameId}`)
        if (!res.ok) return
        const state = await res.json() as GameState
        applyGameState(state)
      } catch {
        // ignore polling errors
      }
    }

    pollRef.current = setInterval(poll, 1500)
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [gameId, loading, applyGameState])

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [gameState?.chat])

  const handleMove = useCallback(
    async (from: Square, to: Square, promotion?: string) => {
      if (!gameState || !playerColor) return
      const playerId = getOrCreatePlayerId()

      // Optimistic update
      const prevFen = chess.fen()
      try {
        chess.move({ from, to, promotion: promotion || 'q' })
        lastFenRef.current = chess.fen()
        setGameState((prev) =>
          prev ? { ...prev, fen: chess.fen(), turn: chess.turn() as 'w' | 'b' } : prev,
        )
      } catch {
        return
      }

      try {
        const res = await fetch(`/api/chess/${gameId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'move', playerId, from, to, promotion }),
        })
        if (!res.ok) {
          // Revert
          chess.load(prevFen)
          lastFenRef.current = prevFen
          setGameState((prev) => (prev ? { ...prev, fen: prevFen } : prev))
          return
        }
        const data = await res.json() as { success: boolean; gameState: GameState }
        applyGameState(data.gameState)
      } catch {
        chess.load(prevFen)
        lastFenRef.current = prevFen
      }
    },
    [gameState, playerColor, chess, gameId, applyGameState],
  )

  const handlePromotionNeeded = useCallback((from: Square, to: Square) => {
    setPromotionPending({ from, to })
  }, [])

  const handlePromotionSelect = useCallback(
    (piece: string) => {
      if (!promotionPending) return
      const { from, to } = promotionPending
      setPromotionPending(null)
      handleMove(from, to, piece)
    },
    [promotionPending, handleMove],
  )

  const handleReset = useCallback(async () => {
    const playerId = getOrCreatePlayerId()
    try {
      const res = await fetch(`/api/chess/${gameId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset', playerId }),
      })
      if (res.ok) {
        const data = await res.json() as { success: boolean; gameState: GameState }
        applyGameState(data.gameState)
      }
    } catch {
      // ignore
    }
  }, [gameId, applyGameState])

  const handleSendChat = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const msg = chatInput.trim()
      if (!msg || !playerColor) return
      const playerId = getOrCreatePlayerId()
      setChatInput('')
      try {
        await fetch(`/api/chess/${gameId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'chat', playerId, message: msg }),
        })
      } catch {
        // ignore
      }
    },
    [chatInput, playerColor, gameId],
  )

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#0f172a' }}>
        <div className="text-white text-xl animate-pulse">Connecting to game…</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ backgroundColor: '#0f172a' }}>
        <div className="text-red-400 text-xl">{error}</div>
        <button
          onClick={() => navigate({ to: '/' })}
          className="px-6 py-2 rounded-lg text-white font-semibold"
          style={{ backgroundColor: '#4a6741' }}
        >
          Back to Lobby
        </button>
      </div>
    )
  }

  if (!gameState) return null

  const isMyTurn = playerColor !== null && gameState.turn === playerColor
  const isGameOver = ['checkmate', 'stalemate', 'draw'].includes(gameState.status)
  const boardDisabled = !isMyTurn || isGameOver || gameState.status === 'waiting'

  const statusMessage = (() => {
    if (gameState.status === 'waiting') return 'Waiting for opponent…'
    if (gameState.status === 'checkmate') {
      const winnerName = gameState.winner === 'w' ? 'White' : 'Black'
      return `Checkmate! ${winnerName} wins!`
    }
    if (gameState.status === 'stalemate') return 'Stalemate! Draw.'
    if (gameState.status === 'draw') return 'Draw!'
    if (gameState.status === 'check') {
      return `${gameState.turn === 'w' ? 'White' : 'Black'} is in check!`
    }
    return `${gameState.turn === 'w' ? 'White' : 'Black'} to move`
  })()

  const roleLabel =
    playerColor === 'w'
      ? 'You are White'
      : playerColor === 'b'
        ? 'You are Black'
        : 'Spectating'

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#0f172a', color: '#e2e8f0' }}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-3 sm:px-6 py-3 gap-2"
        style={{ backgroundColor: '#1e293b', borderBottom: '1px solid #334155' }}
      >
        <button
          onClick={() => navigate({ to: '/' })}
          className="flex items-center gap-1 text-slate-400 hover:text-white transition-colors text-xs sm:text-sm shrink-0"
        >
          ← Back
        </button>
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
          <span className="text-xs text-slate-400 font-mono hidden sm:inline">{gameId.slice(0, 8)}…</span>
          <button
            onClick={copyLink}
            className="text-xs sm:text-sm px-2 sm:px-3 py-1 rounded-lg font-medium transition-colors"
            style={{
              backgroundColor: copied ? '#4a6741' : '#2d3f55',
              color: copied ? '#d4edda' : '#94a3b8',
            }}
          >
            {copied ? '✓ Copied!' : '🔗 Share'}
          </button>
          <button
            onClick={handleReset}
            className="text-xs sm:text-sm px-2 sm:px-3 py-1 rounded-lg font-medium hover:opacity-80 transition-opacity"
            style={{ backgroundColor: '#7f1d1d', color: '#fca5a5' }}
          >
            New
          </button>
        </div>
      </div>

      {/* Main layout */}
      <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 p-3 sm:p-4 lg:p-8 max-w-6xl mx-auto">
        {/* Board section */}
        <div className="flex flex-col items-center gap-3 sm:gap-4 w-full lg:w-auto">
          {/* Turn/status banner */}
          <div
            className="w-full px-4 py-2 rounded-lg text-center font-semibold text-sm"
            style={{
              backgroundColor:
                isGameOver
                  ? '#7f1d1d'
                  : gameState.status === 'check'
                    ? '#78350f'
                    : gameState.status === 'waiting'
                      ? '#1e3a5f'
                      : isMyTurn
                        ? '#1a3a1a'
                        : '#1e293b',
              color:
                isGameOver
                  ? '#fca5a5'
                  : gameState.status === 'check'
                    ? '#fde68a'
                    : gameState.status === 'waiting'
                      ? '#93c5fd'
                      : isMyTurn
                        ? '#86efac'
                        : '#94a3b8',
            }}
          >
            {statusMessage}
          </div>

          <ChessBoard
            chess={chess}
            playerColor={playerColor}
            disabled={boardDisabled}
            lastMoveFrom={gameState.lastMoveFrom}
            lastMoveTo={gameState.lastMoveTo}
            onMove={handleMove}
            onPromotionNeeded={handlePromotionNeeded}
          />

          <div className="text-xs text-slate-500">{roleLabel}</div>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-4 flex-1 min-w-0 lg:max-w-80">
          {/* Captured pieces */}
          <div
            className="rounded-xl p-4"
            style={{ backgroundColor: '#1e293b', border: '1px solid #334155' }}
          >
            <h3 className="text-sm font-semibold text-slate-300 mb-3">Captured Pieces</h3>
            <div className="space-y-2">
              <div>
                <span className="text-xs text-slate-500">White captured: </span>
                <span className="text-base" style={{ color: '#1a1a2e', WebkitTextStroke: '0.5px #aaa' }}>
                  {gameState.capturedByWhite
                    .sort()
                    .map((p) => PIECE_NAMES[p] || p)
                    .join(' ') || '—'}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500">Black captured: </span>
                <span className="text-base" style={{ color: '#ffffff', WebkitTextStroke: '1px #555' }}>
                  {gameState.capturedByBlack
                    .sort()
                    .map((p) => PIECE_NAMES[p] || p)
                    .join(' ') || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Move history */}
          <div
            className="rounded-xl p-4 flex-1"
            style={{
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              maxHeight: 220,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <h3 className="text-sm font-semibold text-slate-300 mb-3">Move History</h3>
            <div className="overflow-y-auto flex-1 space-y-1 text-sm" style={{ fontSize: 13 }}>
              {gameState.moveHistory.length === 0 ? (
                <div className="text-slate-500 text-xs">No moves yet</div>
              ) : (
                Array.from({ length: Math.ceil(gameState.moveHistory.length / 2) }, (_, i) => (
                  <div key={i} className="flex gap-3 items-center">
                    <span className="text-slate-500 w-6 text-right">{i + 1}.</span>
                    <span className="text-slate-200 w-14">{gameState.moveHistory[i * 2]}</span>
                    {gameState.moveHistory[i * 2 + 1] && (
                      <span className="text-slate-400">{gameState.moveHistory[i * 2 + 1]}</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Chat */}
          <div
            className="rounded-xl p-4 flex flex-col"
            style={{
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              height: 220,
            }}
          >
            <h3 className="text-sm font-semibold text-slate-300 mb-3">Chat</h3>
            <div className="flex-1 overflow-y-auto space-y-2 text-xs mb-3">
              {gameState.chat.length === 0 ? (
                <div className="text-slate-500">No messages yet</div>
              ) : (
                gameState.chat.map((msg) => (
                  <div key={msg.id}>
                    <span
                      className="font-semibold"
                      style={{ color: msg.player === 'w' ? '#93c5fd' : '#fda4af' }}
                    >
                      {msg.player === 'w' ? 'White' : 'Black'}:{' '}
                    </span>
                    <span className="text-slate-300">{msg.message}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            {playerColor && (
              <form onSubmit={handleSendChat} className="flex gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Message…"
                  maxLength={200}
                  className="flex-1 rounded-lg px-2 py-1 text-xs outline-none"
                  style={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#e2e8f0' }}
                />
                <button
                  type="submit"
                  className="px-2 py-1 rounded-lg text-xs font-medium"
                  style={{ backgroundColor: '#4a6741', color: '#d4edda' }}
                >
                  Send
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Promotion modal */}
      {promotionPending && playerColor && (
        <PromotionModal
          color={playerColor}
          from={promotionPending.from}
          to={promotionPending.to}
          onSelect={handlePromotionSelect}
          onCancel={() => setPromotionPending(null)}
        />
      )}
    </div>
  )
}
