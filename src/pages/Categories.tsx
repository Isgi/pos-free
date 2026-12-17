import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Field } from '@/components/Field'
import { Empty, Header, Loading, Page } from '@/components/Layout'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useApp } from '@/lib/app'
import { t } from '@/lib/i18n'
import { confirmDialog } from '@/lib/telegram'
import { refreshCatalog, useCatalog } from '@/lib/catalog'

export default function Categories() {
  const { showError } = useApp()
  const { data } = useCatalog()
  const reload = () => refreshCatalog(true)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<number | null>(null)

  const [busy, setBusy] = useState(false)
  async function save() {
    if (busy) return
    setBusy(true)
    try {
      await api.saveCategory({ id: editing ?? undefined, name })
      setName(''); setEditing(null); reload()
    } catch (e) { showError(e) } finally { setBusy(false) }
  }

  return (
    <>
      <Header title={t('manage.categories')} />
      <Page>
        <Field label={editing ? t('categories.rename') : t('categories.new')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={t('categories.placeholder')} />
        <Button size="xl" disabled={busy || !name.trim()} onClick={save}>{editing ? t('common.save') : t('categories.add')}</Button>
        <div className="mt-6">
          {!data ? <Loading /> : data.categories.length === 0 ? <Empty text={t('categories.empty')} /> : data.categories.map((c) => (
            <div key={c.id} className="flex items-center gap-3 border-b border-line py-3">
              <span className="flex-1 text-base">{c.name}</span>
              <span className="text-xs">{t('manage.itemCount', { n: data.products.filter((p) => p.categoryId === c.id).length })}</span>
              <button className="-m-2 p-2" aria-label={t('categories.rename')} onClick={() => { setEditing(c.id); setName(c.name) }}><Pencil className="size-5 text-primary" /></button>
              <button className="-m-2 p-2" aria-label={t('common.remove')} onClick={async () => {
                if (!(await confirmDialog(t('categories.deleteConfirm', { name: c.name })))) return
                try { await api.deleteCategory(c.id); reload() } catch (e) { showError(e) }
              }}><Trash2 className="size-5 text-danger" /></button>
            </div>
          ))}
        </div>
      </Page>
    </>
  )
}
