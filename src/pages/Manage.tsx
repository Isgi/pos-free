import { Header, ListRow, Page, SectionTitle } from '@/components/Layout'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { useLoad } from '@/lib/useLoad'

// Design: 19-product-tab.png ("Manage Store")
export default function Manage() {
  const { go, can } = useApp()
  const { data } = useLoad(api.listCatalog)
  return (
    <>
      <Header title={t('nav.manage')} />
      <Page>
        <SectionTitle>{t('manage.products')}</SectionTitle>
        <ListRow label={t('manage.productList')} meta={data ? t('manage.itemCount', { n: data.products.length }) : undefined} onClick={() => go({ name: 'products' })} />
        <ListRow label={t('manage.categories')} meta={data ? t('manage.categoryCount', { n: data.categories.length }) : undefined} onClick={() => go({ name: 'categories' })} />
        <SectionTitle>{t('manage.printerReceipt')}</SectionTitle>
        <ListRow label={t('nav.printer')} onClick={() => go({ name: 'printer' })} />
        {can('store.update') && <ListRow label={t('manage.storeSettings')} onClick={() => go({ name: 'store' })} />}
        {can('staff.read') && (
          <>
            <SectionTitle>{t('manage.team')}</SectionTitle>
            <ListRow label={t('nav.staff')} onClick={() => go({ name: 'staff' })} />
          </>
        )}
      </Page>
    </>
  )
}
