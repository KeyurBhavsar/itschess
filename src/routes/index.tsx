import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

export const Route = createFileRoute('/')({
  component: ChessLobby,
})

function getOrCreatePlayerId(): string {
  let id = localStorage.getItem('chess-player-id')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('chess-player-id', id)
  }
  return id
}

function ChessLobby() {
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [createError, setCreateError] = useState('')

  async function handleCreate() {
    setCreating(true)
    setCreateError('')
    try {
      const playerId = getOrCreatePlayerId()
      const res = await fetch('/api/chess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId }),
      })
      if (!res.ok) throw new Error('Failed to create game')
      const data = (await res.json()) as { gameId: string }
      navigate({ to: '/game/$gameId', params: { gameId: data.gameId } })
    } catch {
      setCreateError('Could not create game. Please try again.')
      setCreating(false)
    }
  }

  function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    const raw = joinCode.trim()
    if (!raw) return
    // Accept a full URL or just the game ID
    const gameId = raw.includes('/game/') ? raw.split('/game/').pop()! : raw
    navigate({ to: '/game/$gameId', params: { gameId } })
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6"
      style={{ backgroundColor: '#0f172a' }}
    >
      {/* Hero */}
      <div className="text-center mb-8 sm:mb-12">
        <div className="text-5xl sm:text-7xl mb-4 select-none">♟</div>
        <h1 className="text-3xl sm:text-5xl font-bold text-white mb-3">Chess Arena</h1>
        <p className="text-slate-400 text-base sm:text-lg max-w-md mx-auto">
          Play chess with friends in real-time. Create a game and share the link to challenge anyone.
        </p>
      </div>

      {/* Action cards */}
      <div className="flex flex-col sm:flex-row gap-6 w-full max-w-2xl">
        {/* Create */}
        <div
          className="flex-1 rounded-2xl p-8 flex flex-col items-center gap-4"
          style={{ backgroundColor: '#1e293b', border: '1px solid #334155' }}
        >
          <div className="text-4xl">⚔️</div>
          <h2 className="text-xl font-bold text-white">New Game</h2>
          <p className="text-slate-400 text-sm text-center">
            Create a game and get a shareable link for your opponent.
          </p>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="w-full py-3 rounded-xl font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: '#4a6741' }}
          >
            {creating ? 'Creating…' : 'Create Game'}
          </button>
          {createError && <p className="text-red-400 text-xs text-center">{createError}</p>}
        </div>

        {/* Join */}
        <div
          className="flex-1 rounded-2xl p-8 flex flex-col items-center gap-4"
          style={{ backgroundColor: '#1e293b', border: '1px solid #334155' }}
        >
          <div className="text-4xl">🔗</div>
          <h2 className="text-xl font-bold text-white">Join Game</h2>
          <p className="text-slate-400 text-sm text-center">
            Have a game link or ID from a friend? Paste it below.
          </p>
          <form onSubmit={handleJoin} className="w-full flex flex-col gap-3">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Paste game ID or URL…"
              className="w-full px-4 py-3 rounded-xl outline-none text-sm"
              style={{
                backgroundColor: '#0f172a',
                border: '1px solid #334155',
                color: '#e2e8f0',
              }}
            />
            <button
              type="submit"
              disabled={!joinCode.trim()}
              className="w-full py-3 rounded-xl font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
              style={{ backgroundColor: '#2d3f55', color: '#93c5fd' }}
            >
              Join Game
            </button>
          </form>
        </div>
      </div>

      {/* How to play */}
      <div className="mt-8 sm:mt-12 max-w-xl w-full text-center">
        <h3 className="text-slate-300 font-semibold mb-4">How to Play</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-400">
          <div className="flex flex-col items-center gap-2">
            <div className="text-2xl">1️⃣</div>
            <div>
              Create a game — you play as{' '}
              <strong className="text-slate-300">White</strong>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="text-2xl">2️⃣</div>
            <div>
              Share the link — your friend plays as{' '}
              <strong className="text-slate-300">Black</strong>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="text-2xl">3️⃣</div>
            <div>Moves sync in real-time — chat during the game</div>
          </div>
        </div>
      </div>
    </div>
  )
}
