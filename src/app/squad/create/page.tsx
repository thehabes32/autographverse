'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'

export default function CreateSquadPage() {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      toast.error('You must be signed in to create a squad.')
      router.push('/auth/login')
      return
    }

    const { data, error } = await supabase
      .from('squads')
      .insert({ name, created_by: user.id })
      .select()
      .single()

    if (error || !data) {
      toast.error('Failed to create squad.')
    } else {
      // Auto-join as member
      await supabase.from('squad_members').insert({ squad_id: data.id, user_id: user.id })
      toast.success('Squad created!')
      router.push(`/squad/${data.id}`)
    }
    setLoading(false)
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-3xl mb-3">👥</div>
          <h1 className="text-2xl font-black text-white">Create a Squad</h1>
          <p className="text-slate-500 text-sm mt-2">
            Invite friends and compete on a private leaderboard.
          </p>
        </div>

        <div className="bg-bg-card border border-[#1e1e2e] rounded-2xl p-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">
                Squad Name
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                maxLength={40}
                className="w-full bg-[#0d0d18] border border-[#2a2a3a] rounded-xl px-4 py-3 text-sm text-slate-100
                  focus:outline-none focus:border-gold/60 focus:ring-1 focus:ring-gold/30 transition-colors"
                placeholder="Card Bros, The Collectors, etc."
              />
            </div>

            <button
              type="submit"
              disabled={loading || !name.trim()}
              className="w-full py-3 bg-gold text-bg-primary font-bold text-sm rounded-xl
                hover:bg-gold-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating...' : 'Create Squad'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-600 mt-4">
          Premium feature — requires a subscription
        </p>
      </div>
    </div>
  )
}
