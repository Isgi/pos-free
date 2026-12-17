// Shapes returned by tgcloud/endpoints/*. Keep in sync with the SQL column aliases there.

export type Role = 'owner' | 'admin' | 'cashier'
export type PaymentMethod = 'cash' | 'transfer' | 'qris'

export interface Member { userId: number; role: Role; status: 'active' | 'inactive' }
export interface User { id: number; name: string; username: string | null; lang: string | null }
export interface Store {
  id: number; name: string; address: string | null; phone: string | null; currency: string
  tzOffset: number; logo: string | null; receiptFooter: string | null; createdAt: number
  reportHour: number | null; lowStockAt: number; backupEnabled: number; stockEnabled: number
}
export interface Me {
  user: User; member: Member | null; store: Store | null
  permissions: string[]; invitableRoles: Role[]; needsSetup: boolean
}
export interface StaffMember extends Member { name: string | null; username: string | null; createdAt: number }

export interface Category { id: number; name: string; sort: number }
export interface Product {
  id: number; categoryId: number | null; name: string; sku: string | null; barcode: string | null
  price: number; costPrice: number; unit: string; hasImage: number; imageVersion: number; trackStock: number; stock: number; updatedAt: number
}
export interface Catalog { categories: Category[]; products: Product[] }
export interface ProductInput {
  id?: number; categoryId?: number | null; name: string; sku?: string | null; barcode?: string | null
  price: number; costPrice?: number; unit?: string; image?: string | null; trackStock?: boolean; initialStock?: number
}
export interface StockMovement {
  id: number; type: 'sale' | 'purchase' | 'adjustment' | 'return'; quantity: number
  referenceType: string | null; referenceId: number | null; note: string | null; createdAt: number; userName: string | null
}

export interface CheckoutInput {
  clientKey: string
  items: { productId: number; quantity: number }[]
  discount?: number
  note?: string
  expectedTotal?: number
  payment: { method: PaymentMethod; amount?: number; reference?: string }
}
export interface SaleItem { id: number; productId: number; productName: string; quantity: number; unitPrice: number; subtotal: number }
export interface Payment { method: PaymentMethod; amount: number; referenceNumber: string | null }
export interface SaleDetail {
  id: number; receiptNumber: string | null; cashierId: number; cashierName: string | null
  subtotal: number; discount: number; tax: number; total: number; paid: number; change: number
  status: 'pending' | 'completed' | 'failed'; note: string | null; createdAt: number; completedAt: number | null
  items: SaleItem[]; payments: Payment[]
}
export interface SaleSummary {
  id: number; receiptNumber: string | null; total: number; status: string; createdAt: number
  cashierId: number; cashierName: string | null; methods: string | null
}
export interface DailyReport {
  date: string; count: number; gross: number; discount: number; net: number; cancelled: number
  byMethod: { method: PaymentMethod; count: number; amount: number }[]
  topProducts: { productId: number; name: string; quantity: number; amount: number }[]
  week: { date: string; amount: number; count: number }[]
}
