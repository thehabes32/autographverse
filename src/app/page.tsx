import Link from 'next/link'

const SPORT_OPTIONS = [
  { sport: 'basketball', label: 'Basketball', emoji: '🏀' },
  { sport: 'football', label: 'Football', emoji: '🏈' },
  { sport: 'soccer', label: 'Soccer', emoji: '⚽' },
  { sport: 'baseball', label: 'Baseball', emoji: '⚾' },
] as const

export default function HomePage() {
  return (
    <div className="flex flex-col items-center">
      {/* Hero */}
      <section className="w-full max-w-5xl mx-auto px-4 pt-16 pb-12 text-center flex flex-col items-center gap-8">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-gold/30 bg-gold/5 text-gold text-xs font-semibold tracking-widest uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-gold animate-pulse" />
          Daily Game · Free to Play
        </div>

        {/* Heading */}
        <div>
          <h1 className="text-5xl sm:text-7xl font-black tracking-tighter uppercase leading-none gold-foil mb-3">
            Autograph<br />verse
          </h1>
          <p className="text-slate-400 text-lg sm:text-xl max-w-md mx-auto leading-relaxed">
            Can you identify the player from just their autograph?
            A new card drops every day.
          </p>
        </div>

        {/* CTA buttons */}
        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs sm:max-w-sm">
          <Link
            href="/play"
            className="flex-1 px-8 py-4 bg-gold text-bg-primary font-black text-base uppercase tracking-wider rounded-xl
              hover:bg-gold-light transition-colors shadow-lg shadow-gold/20 text-center"
          >
            Play Today
          </Link>
          <Link
            href="/auth/signup"
            className="flex-1 px-8 py-4 border border-[#2a2a3a] text-slate-300 font-semibold text-base rounded-xl
              hover:bg-bg-hover transition-colors text-center"
          >
            Sign Up Free
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section className="w-full max-w-5xl mx-auto px-4 py-12 border-t border-[#1e1e2e]">
        <h2 className="text-xs uppercase tracking-widest text-slate-500 text-center mb-8">How It Works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              step: '01',
              icon: '✍️',
              title: 'See the Autograph',
              desc: 'A cropped autograph from a real trading card is shown. No hints — just the signature.',
            },
            {
              step: '02',
              icon: '🔍',
              title: 'Make Your Guess',
              desc: 'Search for any player across all sports. You get 6 guesses to find the right one.',
            },
            {
              step: '03',
              icon: '🟩',
              title: 'Get Feedback',
              desc: 'Each guess reveals clues: sport, position, team, age, height, and more. Green = correct.',
            },
          ].map(item => (
            <div
              key={item.step}
              className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 card-glow transition-all duration-300"
            >
              <div className="text-3xl mb-3">{item.icon}</div>
              <div className="text-xs text-gold font-bold tracking-widest mb-1">{item.step}</div>
              <h3 className="text-base font-bold text-white mb-2">{item.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Sport picker */}
      <section className="w-full max-w-5xl mx-auto px-4 py-12 border-t border-[#1e1e2e]">
        <div className="bg-gradient-to-br from-bg-card to-[#1a1a2e] border border-gold/20 rounded-2xl p-8 text-center relative overflow-hidden">
          {/* Background shimmer */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-gold/3 to-transparent" />

          <div className="relative">
            <div className="text-gold text-xs font-bold tracking-widest uppercase mb-3">Free · Pick Your Sport</div>
            <h2 className="text-2xl font-black text-white mb-3">Play a sport-specific daily card</h2>
            <p className="text-slate-400 text-sm mb-6 max-w-sm mx-auto">
              Each sport gets its own autograph and its own daily puzzle.
              Pick one below, or stick with the general mix above.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {SPORT_OPTIONS.map(({ sport, label, emoji }) => (
                <Link
                  key={sport}
                  href={`/play?sport=${sport}`}
                  className="px-5 py-3 bg-bg-primary border border-[#2a2a3a] rounded-xl text-sm font-bold text-slate-200
                    hover:border-gold/50 hover:text-gold hover:bg-gold/5 transition-colors"
                >
                  {emoji} {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer spacer */}
      <div className="h-8" />
    </div>
  )
}
