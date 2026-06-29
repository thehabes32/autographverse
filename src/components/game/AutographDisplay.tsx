'use client'

import Image from 'next/image'

interface AutographDisplayProps {
  autographUrl: string
  difficulty: number
  guessesRemaining: number
}

export function AutographDisplay({ autographUrl, difficulty, guessesRemaining }: AutographDisplayProps) {
  return (
    <div className="flex flex-col items-center gap-4">
      {/* Card frame */}
      <div className="relative group">
        {/* Outer glow border */}
        <div className="absolute -inset-0.5 bg-gradient-to-br from-gold/40 via-gold-dark/20 to-gold/40 rounded-2xl blur-sm opacity-60 group-hover:opacity-80 transition-opacity" />

        {/* Card body */}
        <div className="relative bg-bg-card rounded-2xl overflow-hidden border border-[#2a2a3a] shadow-2xl">
          {/* Card header stripe */}
          <div className="h-1.5 bg-gradient-to-r from-gold-dark via-gold to-gold-light" />

          {/* Autograph image */}
          <div className="relative w-[280px] h-[280px] sm:w-[340px] sm:h-[340px]">
            <Image
              src={autographUrl}
              alt="Mystery autograph — who signed this?"
              fill
              className="object-contain p-6"
              priority
              sizes="(max-width: 640px) 280px, 340px"
            />
            {/* Subtle inner vignette */}
            <div className="absolute inset-0 shadow-[inset_0_0_40px_rgba(7,7,15,0.6)] rounded-xl pointer-events-none" />
          </div>

          {/* Card footer stripe */}
          <div className="h-1.5 bg-gradient-to-r from-gold-dark via-gold to-gold-light" />
        </div>
      </div>

      {/* Difficulty + guesses remaining */}
      <div className="flex items-center gap-4 text-sm">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Difficulty:</span>
          <div className="flex gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className={`w-2 h-2 rounded-full ${
                  i < difficulty ? 'bg-gold' : 'bg-[#2a2a3a]'
                }`}
              />
            ))}
          </div>
        </div>
        <span className="text-slate-600">|</span>
        <span className="text-slate-400">
          <span className="text-white font-semibold">{guessesRemaining}</span> guess{guessesRemaining !== 1 ? 'es' : ''} left
        </span>
      </div>

      {/* Hint label */}
      <p className="text-xs text-slate-600 uppercase tracking-widest">
        Whose autograph is this?
      </p>
    </div>
  )
}
