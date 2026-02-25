import { useEffect, useRef, useState, useCallback } from 'react'
import GameOver from './GameOver'
import Leaderboard from './Leaderboard'
import './Game.css'

const STATE = { IDLE: 'idle', PLAYING: 'playing', DEAD: 'dead' }

// All constants scale proportionally with actual canvas dimensions
function getConstants(W, H) {
    const scaleX = W / 480
    const scaleY = H / 640
    // Use the SMALLER of the two scales for element sizing.
    // This keeps the bird and pipes a sane size on any aspect ratio —
    // e.g. a wide 1536×730 desktop won't inflate scaleX to 3.2 and make the bird 250px wide.
    const scale = Math.min(scaleX, scaleY)
    return {
        GRAVITY: 0.25 * scaleY,   // slower fall
        JUMP_V: -7.2 * scaleY,   // smaller hop
        BIRD_W: 120 * scale,
        BIRD_H: 97 * scale,
        PIPE_W: 80 * scale,
        PIPE_GAP: Math.max(235 * scaleY, 195),
        PIPE_SPEED: 3.2 * scaleX,
        PIPE_INTERVAL: 1500,
        GROUND_H: 70 * scaleY,
    }
}

// Get real viewport dimensions — uses dvh equivalent via window to handle mobile browser bars
function getViewport() {
    return { W: window.innerWidth, H: window.innerHeight }
}

export default function Game({ playerName, onResetName }) {
    const canvasRef = useRef(null)
    const stateRef = useRef(STATE.IDLE)
    const birdRef = useRef(null)
    const pipesRef = useRef([])
    const scoreRef = useRef(0)
    const lastPipeTs = useRef(0)
    const animRef = useRef(null)
    const lastTs = useRef(null)
    const birdImg = useRef(null)
    const pipeImg = useRef(null)
    const bgImg = useRef(null)
    const bgX = useRef(0)
    const sizeRef = useRef(getViewport())
    // Grace period: skip collision for first N frames after starting to avoid instant-death
    const graceRef = useRef(0)
    // Deduplicate flap: block re-entry within same animation frame
    const flapLockRef = useRef(false)

    const [score, setScore] = useState(0)
    const [gameState, setGameState] = useState(STATE.IDLE)
    const [showBoard, setShowBoard] = useState(false)
    const [boardRefresh, setBoardRefresh] = useState(0)

    const initBird = useCallback(() => {
        const { W, H } = sizeRef.current
        birdRef.current = { x: W * 0.25, y: H / 2, vy: 0, angle: 0 }
    }, [])

    // ── Load images ────────────────────────────────────────────────────────────
    useEffect(() => {
        const loadImg = (src) => new Promise((res) => {
            const img = new Image()
            img.onload = () => res(img)
            img.onerror = () => res(null)
            img.src = src
        })
        Promise.all(['/assets/bird.png', '/assets/pillar.png', '/assets/bg.png'].map(loadImg))
            .then(([b, p, bg]) => { birdImg.current = b; pipeImg.current = p; bgImg.current = bg })
        initBird()
    }, [initBird])

    // ── Resize / orientation change handler ────────────────────────────────────
    useEffect(() => {
        const handleResize = () => {
            const { W, H } = getViewport()
            const canvas = canvasRef.current
            if (!canvas) return
            canvas.width = W
            canvas.height = H
            sizeRef.current = { W, H }
            // Re-centre bird on resize if idle
            if (stateRef.current === STATE.IDLE) initBird()
        }
        window.addEventListener('resize', handleResize)
        window.addEventListener('orientationchange', handleResize)
        return () => {
            window.removeEventListener('resize', handleResize)
            window.removeEventListener('orientationchange', handleResize)
        }
    }, [initBird])

    // ── Reset ──────────────────────────────────────────────────────────────────
    const resetGame = useCallback(() => {
        initBird()
        pipesRef.current = []
        scoreRef.current = 0
        lastPipeTs.current = 0
        lastTs.current = null
        bgX.current = 0
        graceRef.current = 0
        setScore(0)
        stateRef.current = STATE.IDLE
        setGameState(STATE.IDLE)
    }, [initBird])

    // ── Flap — deduplicated so touch + click can't double-fire ─────────────────
    const flap = useCallback(() => {
        if (stateRef.current === STATE.DEAD) return
        if (flapLockRef.current) return   // skip if already handled this touch
        flapLockRef.current = true
        // Release lock next tick so held-down doesn't repeat
        requestAnimationFrame(() => { flapLockRef.current = false })

        if (stateRef.current === STATE.IDLE) {
            stateRef.current = STATE.PLAYING
            setGameState(STATE.PLAYING)
            graceRef.current = 45   // ~0.75s grace period — no collision at start
        }
        const { W, H } = sizeRef.current
        birdRef.current.vy = getConstants(W, H).JUMP_V
    }, [])

    // ── Input listeners — window-level touch for full-screen tap coverage ──────
    useEffect(() => {
        const onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); flap() } }
        const onTouch = (e) => {
            // Only block default if not interacting with UI buttons/inputs
            if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return
            e.preventDefault()
            flap()
        }
        window.addEventListener('keydown', onKey)
        // Window-level so the whole screen acts as a tap zone on mobile
        window.addEventListener('touchstart', onTouch, { passive: false })
        return () => {
            window.removeEventListener('keydown', onKey)
            window.removeEventListener('touchstart', onTouch)
        }
    }, [flap])

    // ── Draw helpers ───────────────────────────────────────────────────────────
    const drawBg = (ctx, W, H, GROUND_H, ts) => {
        if (bgImg.current) {
            bgX.current -= 0.5
            if (bgX.current <= -W) bgX.current = 0
            ctx.drawImage(bgImg.current, bgX.current, 0, W, H - GROUND_H)
            ctx.drawImage(bgImg.current, bgX.current + W, 0, W, H - GROUND_H)
        } else {
            const sky = ctx.createLinearGradient(0, 0, 0, H - GROUND_H)
            sky.addColorStop(0, '#0d47a1')
            sky.addColorStop(0.5, '#1976d2')
            sky.addColorStop(1, '#42a5f5')
            ctx.fillStyle = sky
            ctx.fillRect(0, 0, W, H - GROUND_H)
            // Animated clouds
            ctx.fillStyle = 'rgba(255,255,255,0.15)'
            const t = ts / 9000
            for (let i = 0; i < 6; i++) {
                const cx = ((i * W * 0.2 + t * W) % (W + 240)) - 120
                const cy = [H * 0.1, H * 0.2, H * 0.32, H * 0.12, H * 0.25, H * 0.18][i]
                ctx.beginPath()
                ctx.ellipse(cx, cy, 70 + i * 12, 26 + i * 4, 0, 0, Math.PI * 2)
                ctx.fill()
            }
        }
    }

    const drawGround = (ctx, W, H, GROUND_H) => {
        ctx.fillStyle = '#795548'
        ctx.fillRect(0, H - GROUND_H, W, GROUND_H)
        ctx.fillStyle = '#66bb6a'
        ctx.fillRect(0, H - GROUND_H, W, 14)
        ctx.fillStyle = 'rgba(0,0,0,0.1)'
        const off = ((-bgX.current * 1.4) % 70 + 70) % 70
        for (let x = -70 + off; x < W + 70; x += 70) {
            ctx.fillRect(x, H - GROUND_H + 16, 44, 5)
        }
    }

    const drawPipes = (ctx, pipes, H, C) => {
        const { PIPE_W, PIPE_GAP, GROUND_H } = C
        pipes.forEach(({ x, gapY }) => {
            const topH = gapY
            const botY = gapY + PIPE_GAP
            const botH = H - GROUND_H - botY

            if (pipeImg.current) {
                if (botH > 0) ctx.drawImage(pipeImg.current, x, botY, PIPE_W, botH)
                ctx.save()
                ctx.translate(x + PIPE_W / 2, topH / 2)
                ctx.scale(1, -1)
                ctx.drawImage(pipeImg.current, -PIPE_W / 2, -topH / 2, PIPE_W, topH)
                ctx.restore()
            } else {
                const grad = ctx.createLinearGradient(x, 0, x + PIPE_W, 0)
                grad.addColorStop(0, '#1b5e20')
                grad.addColorStop(0.35, '#4caf50')
                grad.addColorStop(0.65, '#388e3c')
                grad.addColorStop(1, '#1b5e20')
                const capH = 28, capX = x - 6, capW = PIPE_W + 12
                // Top pipe
                ctx.fillStyle = grad
                ctx.fillRect(x, 0, PIPE_W, Math.max(topH - capH, 0))
                ctx.fillStyle = '#2e7d32'
                ctx.fillRect(capX, topH - capH, capW, capH)
                ctx.fillStyle = 'rgba(255,255,255,0.1)'
                ctx.fillRect(x + 5, 0, 8, Math.max(topH - capH, 0))
                // Bottom pipe
                if (botH > 0) {
                    ctx.fillStyle = grad
                    ctx.fillRect(x, botY + capH, PIPE_W, Math.max(botH - capH, 0))
                    ctx.fillStyle = '#2e7d32'
                    ctx.fillRect(capX, botY, capW, capH)
                    ctx.fillStyle = 'rgba(255,255,255,0.1)'
                    ctx.fillRect(x + 5, botY + capH, 8, Math.max(botH - capH, 0))
                }
            }
        })
    }

    const drawBird = (ctx, bird, C) => {
        const { BIRD_W, BIRD_H } = C
        ctx.save()
        ctx.translate(bird.x, bird.y)
        ctx.rotate(bird.angle)
        if (birdImg.current) {
            ctx.drawImage(birdImg.current, -BIRD_W / 2, -BIRD_H / 2, BIRD_W, BIRD_H)
        } else {
            ctx.fillStyle = '#ffdc50'
            ctx.beginPath()
            ctx.ellipse(0, 0, BIRD_W / 2, BIRD_H / 2, 0, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#ff9500'
            ctx.beginPath()
            ctx.ellipse(BIRD_W * 0.2, BIRD_H * 0.05, BIRD_W * 0.2, BIRD_H * 0.18, 0.3, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.restore()
    }

    const drawScore = (ctx, W, H) => {
        // Scale score size for mobile
        const size = Math.max(Math.floor(Math.min(W, H) / 16), 20)
        ctx.save()
        ctx.font = `bold ${size}px "Press Start 2P", monospace`
        ctx.textAlign = 'center'
        ctx.fillStyle = 'rgba(0,0,0,0.4)'
        ctx.fillText(scoreRef.current, W / 2 + 3, size + 32)
        ctx.fillStyle = '#fff'
        ctx.shadowColor = '#ffdc50'
        ctx.shadowBlur = 16
        ctx.fillText(scoreRef.current, W / 2, size + 29)
        ctx.restore()
    }

    const drawIdleOverlay = (ctx, W, H) => {
        ctx.save()
        // Semi-dark banner
        ctx.fillStyle = 'rgba(0,0,0,0.55)'
        const bannerH = Math.max(H * 0.13, 70)
        ctx.fillRect(0, H * 0.5 - bannerH / 2, W, bannerH)
        const fs = Math.max(Math.floor(Math.min(W, H) / 28), 10)
        ctx.font = `${fs}px "Press Start 2P", monospace`
        ctx.fillStyle = '#fff'
        ctx.textAlign = 'center'
        ctx.fillText('TAP TO START', W / 2, H * 0.5 - 4)
        const fs2 = Math.max(Math.floor(fs * 0.65), 8)
        ctx.font = `${fs2}px "Press Start 2P", monospace`
        ctx.fillStyle = 'rgba(255,255,255,0.55)'
        ctx.fillText('or press SPACE', W / 2, H * 0.5 + fs + 8)
        ctx.restore()
    }

    // ── Collision (AABB with generous padding) ─────────────────────────────────
    // pad = large value → hitbox is much smaller than the visual sprite
    // This prevents false game-overs when the bird is visually clear of pillars
    const checkCollision = (bird, pipes, H, C) => {
        const { BIRD_W, BIRD_H, PIPE_W, PIPE_GAP, GROUND_H } = C
        const padX = BIRD_W * 0.22   // 22% inset on left/right
        const padY = BIRD_H * 0.22   // 22% inset on top/bottom
        const bx1 = bird.x - BIRD_W / 2 + padX, by1 = bird.y - BIRD_H / 2 + padY
        const bx2 = bird.x + BIRD_W / 2 - padX, by2 = bird.y + BIRD_H / 2 - padY
        // Ground / ceiling — use a smaller inset here so ground feel is accurate
        if (by2 >= H - GROUND_H - 4 || by1 <= 2) return true
        for (const p of pipes) {
            if (bx2 > p.x + 4 && bx1 < p.x + PIPE_W - 4) {
                if (by1 < p.gapY + 4 || by2 > p.gapY + PIPE_GAP - 4) return true
            }
        }
        return false
    }

    // ── Game loop ──────────────────────────────────────────────────────────────
    useEffect(() => {
        const canvas = canvasRef.current
        const { W, H } = getViewport()
        canvas.width = W
        canvas.height = H
        const ctx = canvas.getContext('2d')

        const loop = (ts) => {
            animRef.current = requestAnimationFrame(loop)
            lastTs.current = ts

            const { W, H } = sizeRef.current
            const C = getConstants(W, H)
            const { GRAVITY, PIPE_W, PIPE_GAP, PIPE_SPEED, PIPE_INTERVAL, GROUND_H } = C

            ctx.clearRect(0, 0, W, H)
            drawBg(ctx, W, H, GROUND_H, ts)

            const bird = birdRef.current
            const pipes = pipesRef.current

            if (stateRef.current === STATE.PLAYING) {
                bird.vy += GRAVITY
                bird.y += bird.vy
                bird.angle = Math.min(Math.max(bird.vy * 0.06, -0.4), 1.2)

                // Spawn pipes
                if (!lastPipeTs.current || ts - lastPipeTs.current > PIPE_INTERVAL) {
                    const minY = GROUND_H * 0.6 + 50
                    const maxY = H - GROUND_H - PIPE_GAP - 50
                    if (maxY > minY) {
                        const gapY = Math.floor(Math.random() * (maxY - minY) + minY)
                        pipes.push({ x: W + 20, gapY, scored: false })
                    }
                    lastPipeTs.current = ts
                }

                // Move & score pipes
                for (let i = pipes.length - 1; i >= 0; i--) {
                    pipes[i].x -= PIPE_SPEED
                    if (!pipes[i].scored && pipes[i].x + PIPE_W < bird.x) {
                        pipes[i].scored = true
                        scoreRef.current += 1
                        setScore(scoreRef.current)
                    }
                    if (pipes[i].x + PIPE_W < -10) pipes.splice(i, 1)
                }

                // Grace period countdown — skip collision for first N frames
                if (graceRef.current > 0) {
                    graceRef.current--
                } else if (checkCollision(bird, pipes, H, C)) {
                    stateRef.current = STATE.DEAD
                    setGameState(STATE.DEAD)
                }

            } else if (stateRef.current === STATE.IDLE) {
                bird.y = H / 2 + Math.sin(ts / 420) * 12
                bird.x = W * 0.25
                bird.angle = 0
            }

            drawPipes(ctx, pipes, H, C)
            drawGround(ctx, W, H, GROUND_H)
            drawBird(ctx, bird, C)
            drawScore(ctx, W, H)
            if (stateRef.current === STATE.IDLE) drawIdleOverlay(ctx, W, H)
        }

        animRef.current = requestAnimationFrame(loop)
        return () => cancelAnimationFrame(animRef.current)
    }, []) // eslint-disable-line

    const handleRestart = () => { setShowBoard(false); resetGame() }
    const handleScoreSubmitted = () => setBoardRefresh(n => n + 1)

    return (
        <div className="game-fullscreen">
            <canvas
                ref={canvasRef}
                className="game-canvas-fs"
            />

            <div className="player-tag">👤 {playerName}</div>
            <button className="board-btn" onClick={() => setShowBoard(v => !v)}>🏆</button>

            {gameState === STATE.DEAD && !showBoard && (
                <GameOver
                    score={score}
                    playerName={playerName}
                    onRestart={handleRestart}
                    onShowBoard={() => setShowBoard(true)}
                    onScoreSubmitted={handleScoreSubmitted}
                />
            )}
            {showBoard && (
                <Leaderboard
                    refresh={boardRefresh}
                    onClose={() => setShowBoard(false)}
                    onRestart={handleRestart}
                    playerName={playerName}
                    currentScore={gameState === STATE.DEAD ? score : null}
                />
            )}
        </div>
    )
}
