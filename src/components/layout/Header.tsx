'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

const ADMIN_EMAILS = ['ehaber32@gmail.com']

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const supabase = createClient()

  useEffect(() => {
    // Admin link is only shown to the site owner — checked everywhere,
    // dev and prod alike.
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) {
        setUserEmail(user.email)
        setIsAdmin(ADMIN_EMAILS.includes(user.email))
      }
    })
  }, [])

  async function handleSignOut() {
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  return (
    <header className="border-b border-[#1e1e2e] bg-bg-secondary/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 group">
          <span className="text-xl font-black tracking-widest uppercase gold-foil">
            Autographverse
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
          <Link href="/play" className="text-slate-300 hover:text-gold transition-colors">
            Play
          </Link>
          <Link href="/stats" className="text-slate-300 hover:text-gold transition-colors">
            Stats
          </Link>
          <Link href="/giveaway" className="text-slate-300 hover:text-gold transition-colors">
            Giveaway
          </Link>
          <Link href="/upgrade" className="text-slate-300 hover:text-gold transition-colors">
            Premium
          </Link>

          {/* Admin link — only visible to admin emails */}
          {isAdmin && (
            <Link
              href="/admin"
              className="px-3 py-1 rounded-lg bg-gold/10 border border-gold/30 text-gold text-xs font-bold hover:bg-gold/20 transition-colors"
            >
              ⚙ Admin
            </Link>
          )}

          {userEmail ? (
            <button
              onClick={handleSignOut}
              className="px-4 py-1.5 rounded-full border border-[#2a2a3a] text-slate-400 hover:text-white hover:border-slate-500 transition-colors text-sm"
            >
              Sign Out
            </button>
          ) : (
            <Link
              href="/auth/login"
              className="px-4 py-1.5 rounded-full border border-gold/40 text-gold hover:bg-gold/10 transition-colors text-sm"
            >
              Sign In
            </Link>
          )}
        </nav>

        {/* Mobile menu button */}
        <button
          className="md:hidden text-slate-400 hover:text-white p-2"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {menuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile dropdown */}
      {menuOpen && (
        <div className="md:hidden border-t border-[#1e1e2e] bg-bg-secondary px-4 py-3 flex flex-col gap-3 text-sm">
          <Link href="/play" className="text-slate-300 hover:text-gold py-1" onClick={() => setMenuOpen(false)}>Play Today</Link>
          <Link href="/stats" className="text-slate-300 hover:text-gold py-1" onClick={() => setMenuOpen(false)}>Stats</Link>
          <Link href="/giveaway" className="text-slate-300 hover:text-gold py-1" onClick={() => setMenuOpen(false)}>Giveaway</Link>
          <Link href="/upgrade" className="text-slate-300 hover:text-gold py-1" onClick={() => setMenuOpen(false)}>Premium</Link>
          {isAdmin && (
            <Link href="/admin" className="text-gold font-bold py-1" onClick={() => setMenuOpen(false)}>⚙ Admin</Link>
          )}
          {userEmail ? (
            <button onClick={handleSignOut} className="text-slate-500 text-left py-1">Sign Out</button>
          ) : (
            <Link href="/auth/login" className="text-gold py-1" onClick={() => setMenuOpen(false)}>Sign In</Link>
          )}
        </div>
      )}
    </header>
  )
}
