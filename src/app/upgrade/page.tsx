import Link from 'next/link'

const FEATURES_FREE = [
  'Daily general game (all sports)',
  'Basic stats & streaks',
  'Share results',
  'Guest play (no account needed)',
]

const FEATURES_PREMIUM = [
  'Everything in Free',
  'Sport-specific modes (NBA, NFL, MLB, NHL)',
  'Create squads with friends',
  'Private squad leaderboards',
  'Invite friends via link',
  'Sport-filtered stats',
  'Early access to new game modes',
]

export default function UpgradePage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      {/* Header */}
      <div className="text-center mb-12">
        <div className="text-gold text-xs font-bold tracking-widest uppercase mb-3">Premium</div>
        <h1 className="text-3xl sm:text-4xl font-black text-white mb-3">
          Go deeper with<br />your sport
        </h1>
        <p className="text-slate-400 text-base max-w-sm mx-auto">
          Unlock sport-specific modes, squad leaderboards, and more.
        </p>
      </div>

      {/* Pricing cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-12">
        {/* Free */}
        <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 flex flex-col">
          <div className="text-xs text-slate-500 uppercase tracking-widest mb-1">Free</div>
          <div className="text-3xl font-black text-white mb-1">$0</div>
          <div className="text-slate-500 text-sm mb-6">Forever free</div>
          <ul className="space-y-2.5 flex-1 mb-6">
            {FEATURES_FREE.map(f => (
              <li key={f} className="flex items-start gap-2 text-sm text-slate-300">
                <span className="text-green-500 flex-shrink-0 mt-0.5">✓</span>
                {f}
              </li>
            ))}
          </ul>
          <Link
            href="/play"
            className="block text-center py-2.5 border border-[#2a2a3a] text-slate-300 rounded-xl font-semibold text-sm hover:bg-bg-hover transition-colors"
          >
            Play Free
          </Link>
        </div>

        {/* Premium */}
        <div className="relative bg-gradient-to-br from-bg-card to-[#1a1a2e] border border-gold/30 rounded-2xl p-6 flex flex-col overflow-hidden">
          {/* Shimmer */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-gold/3 to-transparent pointer-events-none" />
          {/* Best value badge */}
          <div className="absolute top-4 right-4 px-2 py-0.5 bg-gold/10 border border-gold/30 rounded-full text-gold text-[10px] font-bold uppercase tracking-wider">
            Best Value
          </div>

          <div className="relative">
            <div className="text-xs text-gold uppercase tracking-widest mb-1">Premium</div>
            <div className="text-3xl font-black text-white mb-1">$4.99</div>
            <div className="text-slate-500 text-sm mb-6">per month</div>
            <ul className="space-y-2.5 flex-1 mb-6">
              {FEATURES_PREMIUM.map(f => (
                <li key={f} className="flex items-start gap-2 text-sm text-slate-300">
                  <span className="text-gold flex-shrink-0 mt-0.5">✦</span>
                  {f}
                </li>
              ))}
            </ul>

            {/* Stripe placeholder — swap for real Stripe button when ready */}
            <button
              className="w-full py-3 bg-gold text-bg-primary font-black text-sm rounded-xl hover:bg-gold-light transition-colors shadow-lg shadow-gold/20"
              onClick={() => alert('Stripe integration coming soon! Check back when we launch.')}
            >
              Subscribe — $4.99/mo
            </button>
          </div>
        </div>
      </div>

      {/* Sport mode preview */}
      <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 mb-8">
        <h2 className="text-sm font-bold text-white mb-4">Sport Modes</h2>
        <div className="grid grid-cols-2 gap-3">
          {[
            { emoji: '🏀', sport: 'Basketball', desc: 'NBA & NCAA players' },
            { emoji: '🏈', sport: 'Football', desc: 'NFL players' },
            { emoji: '⚾', sport: 'Baseball', desc: 'MLB players' },
            { emoji: '🏒', sport: 'Hockey', desc: 'NHL players' },
          ].map(item => (
            <div key={item.sport} className="flex items-center gap-3 p-3 bg-[#0d0d18] rounded-xl border border-[#1e1e2e]">
              <span className="text-2xl">{item.emoji}</span>
              <div>
                <div className="text-sm font-semibold text-white">{item.sport}</div>
                <div className="text-xs text-slate-500">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Squad teaser */}
      <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6 text-center">
        <div className="text-2xl mb-3">👥</div>
        <h3 className="text-base font-bold text-white mb-2">Play with Friends</h3>
        <p className="text-slate-500 text-sm mb-2">
          Create a squad, invite your friends, and compete on a private leaderboard.
          See who guesses in fewer tries.
        </p>
        <p className="text-slate-600 text-xs">Premium feature — available at launch</p>
      </div>
    </div>
  )
}
