import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const { name, password } = await req.json()

  const admin = createAdminClient()
  const { data: invite } = await admin.from('invites')
    .select('*, organization:organizations(*)')
    .eq('token', token).maybeSingle()
  if (!invite) return NextResponse.json({ error: 'Invite not found' }, { status: 404 })

  // If this email is already a member of the org, treat this click as a no-op success.
  const { data: usersData } = await admin.auth.admin.listUsers()
  const existingUser = usersData?.users?.find(x => x.email?.toLowerCase() === invite.email.toLowerCase())
  if (existingUser) {
    const { data: existingProfile } = await admin.from('profiles')
      .select('id').eq('user_id', existingUser.id).eq('org_id', invite.org_id).maybeSingle()
    if (existingProfile) {
      await admin.from('invites').update({ used: true }).eq('email', invite.email).eq('org_id', invite.org_id).eq('used', false)
      return NextResponse.json({ success: true, already_member: true })
    }
  }

  // From here we're joining fresh. Reject used/expired links at this point.
  if (invite.used) return NextResponse.json({ error: 'Invite already used' }, { status: 410 })
  if (new Date(invite.expires_at) < new Date()) {
    return NextResponse.json({ error: 'Invite expired' }, { status: 410 })
  }

  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email: invite.email, password, email_confirm: true,
  })
  if (authError || !authData.user) return NextResponse.json({ error: authError?.message || 'Auth failed' }, { status: 400 })

  const org = invite.organization as { timezone: string } | null
  const { error: profileError } = await admin.from('profiles').insert({
    user_id: authData.user.id,
    full_name: name,
    org_id: invite.org_id,
    role: invite.role,
    timezone: org?.timezone || 'Europe/London',
  })
  if (profileError) {
    await admin.auth.admin.deleteUser(authData.user.id)
    return NextResponse.json({ error: profileError.message }, { status: 500 })
  }

  // Mark every outstanding invite for this email+org as used, so sibling links
  // from repeat sends show "already joined" instead of asking to sign up again.
  await admin.from('invites').update({ used: true })
    .eq('email', invite.email).eq('org_id', invite.org_id).eq('used', false)

  return NextResponse.json({ success: true })
}