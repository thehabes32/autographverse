'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.')
      return
    }
    setLoading(true)

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    })

    if (error) {
      toast.error(error.message)
    } else {
      // Update username in profiles
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.from('profiles').update({ username }).eq('id', user.id)
      }
      toast.success('Account created! Check your email to confirm.')
      router.push('/play')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-black tracking-widest uppercase gold-foil">
            Autographverse
          </h1>
          <p className="text-slate-500 text-sm mt-2">Free to join. Streak saving starts now.</p>
        </div>

        {/* Card */}
        <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6">
          <h2 className="text-lg font-bold text-white mb-6">Create Account</h2>

          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">Username</label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                required
                maxLength={20}
                className="w-full bg-[#0d0d18] border border-[#2a2a3a] rounded-xl px-4 py-3 text-sm text-slate-100
                  focus:outline-none focus:border-gold/60 focus:ring-1 focus:ring-gold/30 transition-colors"
                placeholder="cardkid23"
              />
              <p className="text-[11px] text-slate-600 mt-1">Letters, numbers, underscores only</p>
            </div>

            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full bg-[#0d0d18] border border-[#2a2a3a] rounded-xl px-4 py-3 text-sm text-slate-100
                  focus:outline-none focus:border-gold/60 focus:ring-1 focus:ring-gold/30 transition-colors"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={8}
                className="w-full bg-[#0d0d18] border border-[#2a2a3a] rounded-xl px-4 py-3 text-sm text-slate-100
                  focus:outline-none focus:border-gold/60 focus:ring-1 focus:ring-gold/30 transition-colors"
                placeholder="At least 8 characters"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gold text-bg-primary font-bold text-sm rounded-xl
                hover:bg-gold-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating account...' : 'Create Free Account'}
            </button>
          </form>

          <div className="mt-5 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-gold hover:text-gold-light transition-colors">
              Sign in
            </Link>
          </div>

          <div className="mt-3 text-center">
            <Link href="/play" className="text-xs text-slate-600 hover:text-slate-400 transition-colors">
              Skip — continue as guest →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
