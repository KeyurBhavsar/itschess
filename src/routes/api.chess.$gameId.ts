import { createFileRoute } from '@tanstack/react-router'
import '@tanstack/react-start'
import { getStore } from '@netlify/blobs'
import { Chess } from 'chess.js'
import type { GameState } from '@/lib/chess-types'

function computeStatus(chess: Chess): GameState['status'] {
  if (chess.isCheckmate()) return 'checkmate'
  if (chess.isStalemate()) return 'stalemate'
  if (chess.isDraw()) return 'draw'
  if (chess.isCheck()) return 'check'
  return 'playing'
}

export const Route = createFileRoute('/api/chess/$gameId')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const { gameId } = params as unknown as { gameId: string }
          const store = getStore({ name: 'chess-games', consistency: 'strong' })
          const gameState = await store.get(gameId, { type: 'json' }) as GameState | null

          if (!gameState) {
            return Response.json({ error: 'Game not found' }, { status: 404 })
          }

          return Response.json(gameState)
        } catch (error) {
          console.error('Get game error:', error)
          return Response.json({ error: 'Failed to get game' }, { status: 500 })
        }
      },

      POST: async ({ request, params }) => {
        try {
          const { gameId } = params as unknown as { gameId: string }
          const body = await request.json() as {
            action: string
            playerId: string
            from?: string
            to?: string
            promotion?: string
            message?: string
          }
          const { action, playerId } = body

          const store = getStore({ name: 'chess-games', consistency: 'strong' })
          const gameState = await store.get(gameId, { type: 'json' }) as GameState | null

          if (!gameState) {
            return Response.json({ error: 'Game not found' }, { status: 404 })
          }

          if (action === 'join') {
            if (gameState.whitePlayerId === playerId) {
              return Response.json({ color: 'w', gameState })
            }
            if (gameState.blackPlayerId === playerId) {
              return Response.json({ color: 'b', gameState })
            }
            if (!gameState.whitePlayerId) {
              gameState.whitePlayerId = playerId
              await store.setJSON(gameId, gameState)
              return Response.json({ color: 'w', gameState })
            }
            if (!gameState.blackPlayerId) {
              gameState.blackPlayerId = playerId
              if (gameState.status === 'waiting') {
                gameState.status = 'playing'
              }
              await store.setJSON(gameId, gameState)
              return Response.json({ color: 'b', gameState })
            }
            // Spectator
            return Response.json({ color: null, gameState })
          }

          if (action === 'move') {
            const { from, to, promotion } = body

            if (!from || !to) {
              return Response.json({ error: 'from and to required' }, { status: 400 })
            }

            const playerColor =
              gameState.whitePlayerId === playerId
                ? 'w'
                : gameState.blackPlayerId === playerId
                  ? 'b'
                  : null

            if (!playerColor) {
              return Response.json({ error: 'Not a player in this game' }, { status: 403 })
            }
            if (playerColor !== gameState.turn) {
              return Response.json({ error: 'Not your turn' }, { status: 403 })
            }
            if (gameState.status === 'waiting') {
              return Response.json({ error: 'Game not started yet' }, { status: 400 })
            }
            if (['checkmate', 'stalemate', 'draw'].includes(gameState.status)) {
              return Response.json({ error: 'Game is over' }, { status: 400 })
            }

            const chess = new Chess(gameState.fen)

            try {
              const move = chess.move({ from, to, promotion: promotion || 'q' })

              if (!move) {
                return Response.json({ error: 'Invalid move' }, { status: 400 })
              }

              if (move.captured) {
                if (playerColor === 'w') {
                  gameState.capturedByWhite.push(move.captured)
                } else {
                  gameState.capturedByBlack.push(move.captured)
                }
              }

              gameState.moveHistory = chess.history()
              gameState.fen = chess.fen()
              gameState.pgn = chess.pgn()
              gameState.turn = chess.turn() as 'w' | 'b'
              gameState.status = computeStatus(chess)
              gameState.winner = chess.isCheckmate() ? playerColor : null
              gameState.lastMoveAt = Date.now()
              gameState.lastMoveFrom = from
              gameState.lastMoveTo = to

              await store.setJSON(gameId, gameState)
              return Response.json({ success: true, gameState })
            } catch {
              return Response.json({ error: 'Invalid move' }, { status: 400 })
            }
          }

          if (action === 'chat') {
            const { message } = body
            if (!message) return Response.json({ error: 'message required' }, { status: 400 })

            const playerColor =
              gameState.whitePlayerId === playerId
                ? 'w'
                : gameState.blackPlayerId === playerId
                  ? 'b'
                  : null

            if (!playerColor) {
              return Response.json({ error: 'Not a player in this game' }, { status: 403 })
            }

            gameState.chat.push({
              id: crypto.randomUUID(),
              playerId,
              player: playerColor,
              message: message.slice(0, 200),
              timestamp: Date.now(),
            })

            if (gameState.chat.length > 50) {
              gameState.chat = gameState.chat.slice(-50)
            }

            await store.setJSON(gameId, gameState)
            return Response.json({ success: true })
          }

          if (action === 'reset') {
            const playerColor =
              gameState.whitePlayerId === playerId
                ? 'w'
                : gameState.blackPlayerId === playerId
                  ? 'b'
                  : null

            if (!playerColor) {
              return Response.json({ error: 'Not a player in this game' }, { status: 403 })
            }

            const chess = new Chess()
            const newState: GameState = {
              ...gameState,
              fen: chess.fen(),
              pgn: chess.pgn(),
              turn: 'w',
              moveHistory: [],
              capturedByWhite: [],
              capturedByBlack: [],
              status: gameState.blackPlayerId ? 'playing' : 'waiting',
              winner: null,
              lastMoveAt: Date.now(),
              lastMoveFrom: null,
              lastMoveTo: null,
            }

            await store.setJSON(gameId, newState)
            return Response.json({ success: true, gameState: newState })
          }

          return Response.json({ error: 'Invalid action' }, { status: 400 })
        } catch (error) {
          console.error('Update game error:', error)
          return Response.json({ error: 'Failed to update game' }, { status: 500 })
        }
      },
    },
  },
})
