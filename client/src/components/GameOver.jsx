import { useState, useRef, useEffect } from 'react'
import './GameOver.css'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'


export default function GameOver({ score, playerName, onRestart, onShowBoard, onScoreSubmitted }) {
    const [submitted, setSubmitted] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const videoRef = useRef(null)

    // Auto-play the meme video as soon as the overlay appears
    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.play().catch(() => { })
        }
    }, [])

    const handleSubmit = async () => {
        if (submitted || submitting) return
        setSubmitting(true)
        try {
            await fetch(`${API}/scores`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: playerName, score }),
            })
            setSubmitted(true)
            onScoreSubmitted()
        } catch {
            // server offline — score won't be saved
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="gameover-overlay">

            {/* ── Meme video banner ─────────────────────────────── */}
            <div className="meme-banner">
                <div className="meme-label">💀 L BOZO 💀</div>
                <video
                    ref={videoRef}
                    className="meme-video"
                    src="/assets/gameover.mp4"
                    autoPlay
                    loop
                    playsInline
                    muted={false}
                />
            </div>

            {/* ── Score + actions ───────────────────────────────── */}
            <div className="gameover-info">
                <div className="gameover-title">GAME OVER</div>
                <div className="gameover-score">SCORE: {score}</div>

                <div className="submit-row">
                    <span className="submit-label">Playing as: {playerName}</span>
                    {!submitted ? (
                        <button className="btn-board" onClick={handleSubmit} disabled={submitting}>
                            {submitting ? 'Saving...' : '💾 Save Score'}
                        </button>
                    ) : (
                        <span className="score-submitted-msg">✅ Score saved!</span>
                    )}
                </div>

                <div className="gameover-btn-row">
                    <button className="btn-restart" onClick={onRestart}>▶ RESTART</button>
                    <button className="btn-board" onClick={onShowBoard}>🏆 BOARD</button>
                </div>
            </div>

        </div>
    )
}
