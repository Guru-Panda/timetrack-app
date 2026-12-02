'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { Clock, CheckCircle } from 'lucide-react'

export default function InvitePage() {
  const { token } = useParams<{ token: string }>()
  const [invite, setInvite] = useState<{ email: string; org_name: string; already_member?: boolean } | null>(null)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)
  const [inviteError, setInviteError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/invites/${token}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) setInviteError(data.error)
        else setInvite(data)
      })
      .catch(() => setInviteError('Could not load invite. Please try again.'))
      .finally(() => setChecking(false))
  }, [token])

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch(`/api/invites/${token}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      // Sign in server-side so session cookies are set correctly
      const loginRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: invite!.email, password }),
      })
      if (!loginRes.ok) {
        const loginData = await loginRes.json().catch(() => ({}))
        throw new Error(loginData.error ?? 'Login failed')
      }

      toast.success('Welcome to the team!')
      window.location.href = '/overview'
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to accept invite')
      setLoading(false)
    }
  }

  if (checking) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span className="animate-spin" style={{ width: 32, height: 32, border: '3px solid var(--purple)', borderTop: '3px solid transparent', borderRadius: '50%', display: 'inline-block' }} />
    </div>
  )

  if (inviteError) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div className="card" style={{ padding: '2rem', maxWidth: 400, width: '100%', textAlign: 'center' }}>
        <p style={{ color: 'var(--red)', fontWeight: 600, marginBottom: '0.5rem' }}>Invite not found or expired</p>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>{inviteError}</p>
        <a href="/login" style={{ color: 'var(--purple-pale)', fontSize: '0.875rem' }}>Go to login →</a>
      </div>
    </div>
  )

  if (!invite) return null

  if (invite.already_member) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div className="card" style={{ padding: '2rem', maxWidth: 400, width: '100%', textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <CheckCircle size={22} color="var(--green)" />
          <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>You&apos;re already a member</span>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
          <strong style={{ color: 'var(--text-primary)' }}>{invite.email}</strong> is already part of
          <strong style={{ color: 'var(--purple-pale)' }}> {invite.org_name}</strong>. No need to accept this invite again.
        </p>
        <a href="/login" className="btn-primary" style={{ display: 'inline-block', padding: '0.6rem 1.25rem', textDecoration: 'none' }}>Go to login →</a>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <div style={{ background: 'var(--purple)', borderRadius: '10px', padding: '8px', display: 'flex' }}>
              <Clock size={22} color="white" />
            </div>
            <span style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>TimeTrack</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <CheckCircle size={18} color="var(--green)" />
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>You&apos;ve been invited!</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            Join <strong style={{ color: 'var(--purple-pale)' }}>{invite.org_name}</strong> on TimeTrack
          </p>
        </div>

        <div className="card" style={{ padding: '2rem' }}>
          <form onSubmit={handleAccept} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label className="label">Email</label>
              <input className="input" value={invite.email} disabled style={{ opacity: 0.6 }} />
            </div>
            <div>
              <label className="label">Your name</label>
              <input className="input" placeholder="Jane Smith" value={name} onChange={e => setName(e.target.value)} required />
            </div>
            <div>
              <label className="label">Set a password</label>
              <input className="input" type="password" placeholder="Min. 8 characters" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} />
            </div>
            <button className="btn-primary" type="submit" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '0.625rem' }}>
              {loading
                ? <span className="animate-spin" style={{ width: 16, height: 16, border: '2px solid white', borderTop: '2px solid transparent', borderRadius: '50%', display: 'inline-block' }} />
                : 'Accept & join workspace'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
