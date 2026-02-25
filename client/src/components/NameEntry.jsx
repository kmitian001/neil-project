import { useState } from 'react'
import './NameEntry.css'

export default function NameEntry({ onSubmit }) {
    const [name, setName] = useState('')
    const [error, setError] = useState('')

    const handleSubmit = (e) => {
        e.preventDefault()
        const trimmed = name.trim()
        if (!trimmed) {
            setError('Please enter a name!')
            return
        }
        onSubmit(trimmed)
    }

    return (
        <div className="name-entry-bg">
            <div className="name-entry-card">
                {/* Animated icon */}
                <div className="bird-icon">
                    <img src="/assets/neil-icon.png" alt="neil" className="neil-icon-img" />
                </div>

                <h1 className="game-title">FLAPPY NEIL</h1>
                <p className="subtitle">Enter your name to play</p>

                <form onSubmit={handleSubmit} className="name-form">
                    <input
                        type="text"
                        className="name-input"
                        placeholder="Your name..."
                        maxLength={20}
                        value={name}
                        onChange={(e) => { setName(e.target.value); setError('') }}
                        autoFocus
                    />
                    {error && <p className="error-msg">{error}</p>}
                    <button type="submit" className="play-btn">
                        ▶ PLAY
                    </button>
                </form>

                <p className="hint">Press SPACE / TAP to flap!</p>
            </div>
        </div>
    )
}
