'use client'

// GiveawayWheel — pure CSS/React conic-gradient prize wheel.
// One slice per entrant. When a winner has been drawn, the wheel spins
// itself (deterministically, landing exactly on the winner's slice under
// the fixed pointer) so EVERY visitor who opens /giveaway sees the same
// reveal animation — not just the winner or the people who entered.
// No external libraries; the spin is a single CSS `transform: rotate()`
// transition computed from the winner's slice angle.

import { useEffect, useRef, useState } from 'react'

interface WheelEntry {
  id: string
  username: string
}

interface GiveawayWheelProps {
  entries: WheelEntry[]
  /** Username of the winner, or null if no winner has been drawn yet. */
  winnerUsername: string | null
}

const WHEEL_COLORS = ['#9333ea', '#7e22ce', '#a855f7', '#6d28d9']
const WHEEL_SIZE = 288 // px — matches w-72/h-72
const LABEL_RADIUS = 108 // px from center, inside the rim

function buildConicGradient(n: number): string {
  if (n === 0) return 'conic-gradient(#1a1a2a, #1a1a2a)'
  const slice = 360 / n
  const stops: string[] = []
  for (let i = 0; i < n; i++) {
    const color = WHEEL_COLORS[i % WHEEL_COLORS.length]
    stops.push(`${color} ${i * slice}deg ${(i + 1) * slice}deg`)
  }
  return `conic-gradient(from 0deg, ${stops.join(', ')})`
}

export function GiveawayWheel({ entries, winnerUsername }: GiveawayWheelProps) {
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const hasSpunRef = useRef(false)

  const n = entries.length
  const slice = n > 0 ? 360 / n : 360

  useEffect(() => {
    if (!winnerUsername || n === 0 || hasSpunRef.current) return
    const winnerIndex = entries.findIndex((e) => e.username === winnerUsername)
    if (winnerIndex === -1) return

    hasSpunRef.current = true
    // Middle angle of the winner's slice, measured clockwise from the top.
    const winnerMiddleAngle = winnerIndex * slice + slice / 2
    // Spin a few extra full turns for drama, then land exactly on the
    // winner under the fixed top pointer.
    const extraSpins = 5
    const target = extraSpins * 360 + ((360 - winnerMiddleAngle) % 360)

    // Defer so the wheel commits its resting (0deg) frame first —
    // otherwise the browser can skip straight to the end state.
    const t = setTimeout(() => {
      setSpinning(true)
      setRotation(target)
    }, 350)
    return () => clearTimeout(t)
  }, [winnerUsername, entries, n, slice])

  function handleTransitionEnd() {
    if (spinning) {
      setSpinning(false)
      setRevealed(true)
    }
  }

  if (n === 0) {
    return (
      <div className="flex flex-col items-center gap-4">
        <div
          className="rounded-full border-4 border-[#2a2a3a] bg-[#13131f] flex items-center justify-center"
          style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}
        >
          <p className="text-slate-600 text-sm text-center px-8">No entries yet — solve Sunday&apos;s puzzle to be the first in!</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="relative" style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}>
        {/* Fixed pointer */}
        <div
          className="absolute left-1/2 -translate-x-1/2 z-10"
          style={{ top: -10 }}
        >
          <div
            className="w-0 h-0"
            style={{
              borderLeft: '12px solid transparent',
              borderRight: '12px solid transparent',
              borderTop: '20px solid #c084fc',
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))',
            }}
          />
        </div>

        {/* Rotating wheel */}
        <div
          onTransitionEnd={handleTransitionEnd}
          className="absolute inset-0 rounded-full border-4 border-gold/40 shadow-2xl overflow-hidden"
          style={{
            background: buildConicGradient(n),
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? 'transform 4.5s cubic-bezier(0.12, 0.67, 0.1, 1)' : 'none',
          }}
        >
          {entries.map((e, i) => {
            const middleAngle = i * slice + slice / 2
            return (
              <div
                key={e.id}
                className="absolute top-1/2 left-1/2 w-0 h-0"
                style={{ transform: `rotate(${middleAngle}deg)` }}
              >
                <span
                  className="absolute text-[10px] font-semibold text-white/90 whitespace-nowrap overflow-hidden text-ellipsis"
                  style={{
                    top: -LABEL_RADIUS,
                    left: 0,
                    width: 64,
                    transform: 'translate(-50%, -50%) rotate(90deg)',
                    textShadow: '0 1px 2px rgba(0,0,0,0.6)',
                  }}
                >
                  {e.username}
                </span>
              </div>
            )
          })}
        </div>

        {/* Center hub */}
        <div
          className="absolute rounded-full bg-bg-card border-2 border-gold/60 flex items-center justify-center text-lg"
          style={{ width: 44, height: 44, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}
        >
          🃏
        </div>
      </div>

      {/* Status / winner reveal */}
      {winnerUsername && spinning && !revealed && (
        <p className="text-sm text-gold font-semibold animate-pulse">Drawing this week&apos;s winner...</p>
      )}

      {winnerUsername && revealed && (
        <div className="win-glow text-center rounded-2xl bg-gold/10 border border-gold/40 px-8 py-5">
          <div className="text-3xl mb-1">🏆</div>
          <div className="text-xs uppercase tracking-widest text-slate-500">This week&apos;s winner</div>
          <div className="text-2xl font-black text-gold mt-1">{winnerUsername}</div>
        </div>
      )}

      {!winnerUsername && (
        <p className="text-sm text-slate-500">
          {n} {n === 1 ? 'person' : 'people'} entered so far — the wheel spins once the winner is drawn.
        </p>
      )}
    </div>
  )
}
