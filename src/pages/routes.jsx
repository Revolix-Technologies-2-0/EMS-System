import Dashboard from './Dashboard'
import Products from './Products'
import Vendors from './Vendors'
import Purchases from './Purchases'
import Inventory from './Inventory'
import Manufacturing from './Manufacturing'
import Orders from './Orders'
import Invoices from './Invoices'
import Reconcile from './Reconcile'
import Workers from './Workers'
import Account from './Account'

const p = (d) => <path d={d} />
export const NAV = [
  { path: 'dashboard', title: 'Dashboard', component: Dashboard, icon: p('m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z') },
  { path: 'orders', title: 'Orders', component: Orders, icon: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 8h10M7 12h10M7 16h6" /></> },
  { path: 'invoices', title: 'Invoices', component: Invoices, icon: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></> },
  { path: 'products', title: 'Products', component: Products, icon: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></> },
  { path: 'inventory', title: 'Inventory', component: Inventory, icon: <><path d="M3 9h18v11H3z" /><path d="M3 9 5 4h14l2 5M9 13h6" /></> },
  { path: 'purchases', title: 'Purchases', component: Purchases, icon: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8a3 3 0 0 1 6 0" /></> },
  { path: 'vendors', title: 'Vendors', component: Vendors, icon: <><circle cx="9" cy="8" r="3" /><path d="M3 20a6 6 0 0 1 12 0M17 11a3 3 0 1 0 0-6M18 14a5 5 0 0 1 3 4v2" /></> },
  { path: 'manufacturing', title: 'Manufacturing', component: Manufacturing, icon: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></> },
  { path: 'reconcile', title: 'Reconcile', component: Reconcile, ownerOnly: true, icon: <><path d="M4 12a8 8 0 0 1 14-5l2-2v6h-6l2-2a5 5 0 0 0-9 2M20 12a8 8 0 0 1-14 5l-2 2v-6h6l-2 2a5 5 0 0 0 9-2" /></> },
  { path: 'workers', title: 'Workers', component: Workers, ownerOnly: true, icon: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0M19 4v6M16 7h6" /></> },
  { path: 'account', title: 'Account', component: Account, icon: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></> },
]
