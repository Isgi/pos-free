import { useEffect, useState } from 'react'
import { ErrorBox, Loading, Page } from '@/components/Layout'
import { api } from '@/lib/api'
import { AppProvider, errorMessage, useApp } from '@/lib/app'
import { t, useLang } from '@/lib/i18n'
import { startParam } from '@/lib/telegram'
import type { Me } from '@/lib/types'
import Account from '@/pages/Account'
import Cart from '@/pages/Cart'
import Cashier from '@/pages/Cashier'
import Categories from '@/pages/Categories'
import History from '@/pages/History'
import Manage from '@/pages/Manage'
import Payment from '@/pages/Payment'
import PrinterSettings from '@/pages/PrinterSettings'
import ProductForm from '@/pages/ProductForm'
import Products from '@/pages/Products'
import Report from '@/pages/Report'
import SaleDetail from '@/pages/SaleDetail'
import Staff from '@/pages/Staff'
import StoreSettings from '@/pages/StoreSettings'
import Success from '@/pages/Success'
import { NoAccess, StoreSetup } from '@/pages/Welcome'

function Screens() {
  const { me, screen } = useApp()
  useLang() // re-render everything when the language changes
  if (!me.member || me.member.status !== 'active') return <NoAccess />
  if (me.needsSetup) return me.member.role === 'owner' ? <StoreSetup /> : <NoAccess message={t('noAccess.notReady')} />
  switch (screen.name) {
    case 'cashier': return <Cashier />
    case 'cart': return <Cart />
    case 'payment': return <Payment />
    case 'success': return <Success saleId={screen.saleId} />
    case 'history': return <History />
    case 'sale': return <SaleDetail saleId={screen.saleId} />
    case 'report': return <Report />
    case 'manage': return <Manage />
    case 'products': return <Products />
    case 'product': return <ProductForm key={screen.productId ?? 'new'} productId={screen.productId} />
    case 'categories': return <Categories />
    case 'staff': return <Staff />
    case 'printer': return <PrinterSettings />
    case 'store': return <StoreSettings />
    case 'account': return <Account />
  }
}

export default function App() {
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [inviteError, setInviteError] = useState<string | null>(null)

  async function boot() {
    setError(null)
    try {
      let current = await api.me()
      // Opened from a staff invite link: t.me/<bot>?startapp=inv_<token>
      if (startParam?.startsWith('inv_') && current.member?.status !== 'active') {
        try {
          await api.redeemInvite()
          current = await api.me()
        } catch (e) {
          setInviteError(errorMessage(e))
        }
      }
      setMe(current)
    } catch (e) {
      setError(e)
    }
  }
  useEffect(() => { void boot() }, [])

  if (error) return <Page className="pt-16"><ErrorBox error={error} onRetry={boot} /></Page>
  if (!me) return <Loading />
  if (inviteError && !me.member) return <NoAccess message={inviteError} />
  return <AppProvider initial={me}><Screens /></AppProvider>
}
