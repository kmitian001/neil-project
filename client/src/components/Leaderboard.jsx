import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'


const MEDALS = ['🥇', '🥈', '🥉']

export default function Leaderboard({ refresh, onClose, onRestart, playerName, currentScore }) {
    const [scores, setScores] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(false)

    useEffect(() => {
        setLoading(true)
        setError(false)
        fetch(`${API}/scores`)
            .then(r => r.json())
            .then(data => { setScores(data); setLoading(false) })
            .catch(() => { setError(true); setLoading(false) })
    }, [refresh])

    return (
        <div className="leaderboard-overlay">
            <div className="lb-title">🏆 LEADERBOARD</div>

            {loading && <p className="lb-empty">Loading...</p>}
            {error && <p className="lb-empty">⚠ Could not reach server</p>}

            {!loading && !error && scores.length === 0 && (
                <p className="lb-empty">No scores yet. Be the first!</p>
            )}

            {!loading && !error && scores.length > 0 && (
                <table className="lb-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>NAME</th>
                            <th>SCORE</th>
                            <th>DATE</th>
                        </tr>
                    </thead>
                    <tbody>
                        {scores.map((s, i) => {
                            const isYou = s.name === playerName && s.score === currentScore
                            const rankClass = i < 3 ? `lb-rank-${i + 1}` : ''
                            return (
                                <tr key={s.id} className={`${rankClass} ${isYou ? 'lb-you' : ''}`}>
                                    <td>{MEDALS[i] ?? i + 1}</td>
                                    <td>{s.name}{isYou ? ' ◀' : ''}</td>
                                    <td>{s.score}</td>
                                    <td>{new Date(s.date).toLocaleDateString()}</td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            )}

            <div className="lb-btn-row">
                <button className="btn-restart" onClick={onRestart}>▶ PLAY</button>
                <button className="btn-board" onClick={onClose}>✕ CLOSE</button>
            </div>
        </div>
    )
}
