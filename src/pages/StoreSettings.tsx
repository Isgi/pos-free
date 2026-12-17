import { Header, Page } from '@/components/Layout'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { StoreForm } from './StoreForm'

export default function StoreSettings() {
  const { me, setMe, toast, back } = useApp()
  return (
    <>
      <Header title={t('manage.storeSettings')} />
      <Page>
        <StoreForm store={me.store} submitLabel={t('common.save')} onSaved={(store) => { setMe({ ...me, store }); toast(t('common.saved')); back() }} />
      </Page>
    </>
  )
}
