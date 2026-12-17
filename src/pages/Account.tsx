import { Choice } from '@/components/Field'
import { BottomNav } from '@/components/Nav'
import { Header, ListRow, Page, SectionTitle } from '@/components/Layout'
import { useApp } from '@/lib/app'
import { setLang, t, useLang, type Lang, type MessageKey } from '@/lib/i18n'
import { telegramUser } from '@/lib/telegram'
import { HomeScreenRow } from '@/components/HomeScreen'

// Design: 21-account-tab.png
export default function Account() {
  const { me, go, can } = useApp()
  const lang = useLang()
  const photo = (telegramUser as { photo_url?: string } | undefined)?.photo_url
  return (
    <>
      <Header title={t('nav.account')} />
      <Page>
        <div className="mb-6 flex items-center gap-4">
          {photo
            ? <img src={photo} alt="" className="size-20 rounded-full object-cover shadow-image" />
            : <div className="flex size-20 items-center justify-center rounded-full bg-brand-gradient text-2xl font-medium text-white shadow-image">{me.user.name.slice(0, 1)}</div>}
          <div>
            <p className="text-[22px] font-medium">{me.user.name}</p>
            {me.user.username && <p className="text-xs">@{me.user.username}</p>}
            <p className="text-xs">{t(`role.${me.member!.role}` as MessageKey)} · {me.store?.name}</p>
          </div>
        </div>
        <SectionTitle>{t('account.language')}</SectionTitle>
        <Choice<Lang> value={lang} onChange={setLang} options={[{ value: 'id', label: 'Bahasa Indonesia' }, { value: 'en', label: 'English' }]} />
        {can('catalog.write') && <ListRow label={t('nav.manage')} onClick={() => go({ name: 'manage' })} />}
        <ListRow label={t('nav.printer')} onClick={() => go({ name: 'printer' })} />
        <HomeScreenRow />
        <p className="mt-6 text-base font-medium">POS v{__APP_VERSION__}</p>
      </Page>
      <BottomNav active="account" />
    </>
  )
}
