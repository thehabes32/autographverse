import Link from 'next/link'

export function Footer() {
  return (
    <footer className="border-t border-[#1e1e2e] bg-bg-secondary mt-auto">
      <div className="max-w-5xl mx-auto px-4 py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <span className="font-bold tracking-widest uppercase text-slate-600">
          Autographverse
        </span>
        <div className="flex gap-5">
          <Link href="/play" className="hover:text-slate-300 transition-colors">Play</Link>
          <Link href="/giveaway" className="hover:text-slate-300 transition-colors">Giveaway</Link>
          <Link href="/upgrade" className="hover:text-slate-300 transition-colors">Premium</Link>
          <Link href="/stats" className="hover:text-slate-300 transition-colors">Stats</Link>
        </div>
        <span>© {new Date().getFullYear()} Autographverse. All rights reserved.</span>
      </div>
    </footer>
  )
}
