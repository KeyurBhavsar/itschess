export interface ChatMessage {
  id: string
  playerId: string
  player: 'w' | 'b'
  message: string
  timestamp: number
}

export interface GameState {
  id: string
  fen: string
  pgn: string
  turn: 'w' | 'b'
  moveHistory: string[]
  capturedByWhite: string[]
  capturedByBlack: string[]
  status: 'waiting' | 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw'
  winner: 'w' | 'b' | null
  whitePlayerId: string | null
  blackPlayerId: string | null
  chat: ChatMessage[]
  createdAt: number
  lastMoveAt: number
  lastMoveFrom: string | null
  lastMoveTo: string | null
}
