import { useState } from 'react'
import NameEntry from './components/NameEntry'
import Game from './components/Game'
import './App.css'

export default function App() {
  const [playerName, setPlayerName] = useState(null)

  return (
    <div className="app-wrapper">
      {!playerName ? (
        <NameEntry onSubmit={setPlayerName} />
      ) : (
        <Game playerName={playerName} onResetName={() => setPlayerName(null)} />
      )}
    </div>
  )
}
