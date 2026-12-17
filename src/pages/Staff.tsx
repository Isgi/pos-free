import { Copy, Send, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Card, ErrorBox, Header, Loading, Page, SectionTitle } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t, type MessageKey } from '@/lib/i18n'
import { confirmDialog, shareLink } from '@/lib/telegram'
import { useLoad } from '@/lib/useLoad'
import type { Role, StaffMember } from '@/lib/types'

export default function Staff() {
  const { me, can, showError, toast } = useApp()
  const { data, error, reload } = useLoad(api.listMembers)
  const [invite, setInvite] = useState<{ link: string; role: Role } | null>(null)

  async function makeInvite(role: Role) {
    try { setInvite(await api.createInvite(role)) } catch (e) { showError(e) }
  }

  async function change(m: StaffMember, patch: { role?: Role; status?: 'active' | 'inactive' }) {
    const name = m.name ?? ''
    const question = patch.status === 'inactive' ? t('staff.disableConfirm', { name })
      : patch.status === 'active' ? t('staff.enableConfirm', { name })
      : t('staff.roleConfirm', { name, role: t(`role.${patch.role}` as MessageKey) })
    if (!(await confirmDialog(question))) return
    try { await api.updateMember({ userId: m.userId, ...patch }); reload() } catch (e) { showError(e) }
  }

  return (
    <>
      <Header title={t('nav.staff')} />
      <Page>
        <SectionTitle>{t('staff.invite')}</SectionTitle>
        <p className="mb-3 text-sm text-muted-foreground">{t('staff.inviteHint')}</p>
        <div className="flex gap-2">
          {me.invitableRoles.map((r) => (
            <Button key={r} variant="brandOutline" className="h-11 flex-1" onClick={() => makeInvite(r)}>
              <UserPlus /> {t(`role.${r}` as MessageKey)}
            </Button>
          ))}
        </div>
        {invite && (
          <Card className="mt-4 p-4">
            <p className="text-sm">{t('staff.linkReady', { role: t(`role.${invite.role}` as MessageKey) })}</p>
            <p className="my-2 rounded-sm bg-field p-2 text-xs break-all">{invite.link}</p>
            <div className="flex gap-2">
              <Button className="h-10 flex-1" onClick={() => shareLink(invite.link, t('staff.shareText', { store: me.store?.name ?? '' }))}><Send /> {t('staff.share')}</Button>
              <Button variant="brandOutline" className="h-10 flex-1" onClick={async () => {
                try {
                  if (!navigator.clipboard) throw new Error('no clipboard')
                  await navigator.clipboard.writeText(invite.link)
                  toast(t('staff.copied'))
                } catch {
                  toast(t('staff.copyFailed'), 'error')
                }
              }}><Copy /> {t('staff.copy')}</Button>
            </div>
          </Card>
        )}
        <SectionTitle>{t('staff.members')}</SectionTitle>
        {!data ? (error ? <ErrorBox error={error} onRetry={reload} /> : <Loading />) : data.map((m) => (
          <div key={m.userId} className="border-b border-line py-3">
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-base ${m.status === 'inactive' ? 'line-through opacity-50' : ''}`}>{m.name}{m.username ? ` (@${m.username})` : ''}</p>
                <p className="text-xs text-muted-foreground">{t(`role.${m.role}` as MessageKey)}{m.status === 'inactive' ? ` · ${t('staff.inactive')}` : ''}</p>
              </div>
              {can('staff.manage') && m.role !== 'owner' && (
                <div className="flex gap-1 text-xs text-primary [&>button]:px-2 [&>button]:py-2.5">
                  {m.status === 'active' && <button onClick={() => change(m, { role: m.role === 'admin' ? 'cashier' : 'admin' })}>{m.role === 'admin' ? t('staff.makeCashier') : t('staff.makeAdmin')}</button>}
                  <button className={m.status === 'active' ? 'text-danger' : ''} onClick={() => change(m, { status: m.status === 'active' ? 'inactive' : 'active' })}>
                    {m.status === 'active' ? t('staff.disable') : t('staff.enable')}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </Page>
    </>
  )
}
