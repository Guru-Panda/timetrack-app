import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = createAdminClient()
  const { data: invite } = await admin.from('invites')
    .select('email, used, expires_at, org_id, organization:organizations(name)')
    .eq('token', token).maybeSingle()
  if (!invite) return NextResponse.json({ error: 'Invite not found' }, { status: 404 })

  const org = invite.organization as unknown as { name: string } | null

  // If this email is already a member of this org, surface a friendly state
  // instead of a 404, so clicking any of several invite links Just Works.
  const { data: authUser } = await admin.auth.admin.listUsers()
  const u = authUser?.users?.find(x => x.email?.toLowerCase() === invite.email.toLowerCase())
  if (u) {
    const { data: profile } = await admin.from('profiles')
      .select('id, removed_at').eq('user_id', u.id).eq('org_id', invite.org_id).maybeSingle()
    // Only "already member" if the profile is active. A removed profile means
    // they can rejoin via this link and we'll reactivate their old data.
    if (profile && !profile.removed_at) {
      return NextResponse.json({ email: invite.email, org_name: org?.name, already_member: true })
    }
  }

  if (invite.used) return NextResponse.json({ error: 'Invite already used' }, { status: 410 })
  if (new Date(invite.expires_at) < new Date()) {
    return NextResponse.json({ error: 'Invite expired' }, { status: 410 })
  }

  return NextResponse.json({ email: invite.email, org_name: org?.name })
}

export async function DELETE(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = createAdminClient()

  // Verify the invite belongs to the caller's org
  const { data: profile } = await admin.from('profiles').select('org_id, role').eq('user_id', user.id).single()
  if (!profile || profile.role === 'member') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: invite } = await admin.from('invites').select('org_id').eq('token', token).maybeSingle()
  if (!invite || invite.org_id !== profile.org_id) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await admin.from('invites').delete().eq('token', token)
  return NextResponse.json({ success: true })
}
