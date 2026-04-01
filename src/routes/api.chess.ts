import { createFileRoute } from '@tanstack/react-router'
import '@tanstack/react-start'
import { getStore } from '@netlify/blobs'
import { Chess } from 'chess.js'
import type { GameState } from '@/lib/chess-types'

export const Route = createFileRoute('/api/chess')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.json()
          const { playerId } = body as { playerId: string }

          if (!playerId) {
            return Response.json({ error: 'playerId required' }, { status: 400 })
          }

          const chess = new Chess()
          const gameId = crypto.randomUUID()

          const gameState: GameState = {
            id: gameId,
            fen: chess.fen(),
            pgn: chess.pgn(),
            turn: 'w',
            moveHistory: [],
            capturedByWhite: [],
            capturedByBlack: [],
            status: 'waiting',
            winner: null,
            whitePlayerId: playerId,
            blackPlayerId: null,
            chat: [],
            createdAt: Date.now(),
            lastMoveAt: Date.now(),
            lastMoveFrom: null,
            lastMoveTo: null,
          }

          const store = getStore({ name: 'chess-games', consistency: 'strong' })
          await store.setJSON(gameId, gameState)

          return Response.json({ gameId, color: 'w' })
        } catch (error) {
          console.error('Create game error:', error)
          return Response.json({ error: 'Failed to create game' }, { status: 500 })
        }
      },
    },
  },
})
