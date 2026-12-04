export const DEFAULT_PAYMENT_CONFIG = {
  cod: { enabled: true, max_amount: null },
  bkash: { enabled: false, number: '', instructions: '' },
  nagad: { enabled: false, number: '', instructions: '' },
  rocket: { enabled: false, number: '', instructions: '' },
  sslcommerz: { enabled: false, store_id: '', store_passwd: '', sandbox: true },
}

export function normalizePaymentConfig(raw) {
  const cfg = raw && typeof raw === 'object' ? raw : {}
  return {
    cod: { ...DEFAULT_PAYMENT_CONFIG.cod, ...(cfg.cod || {}) },
    bkash: { ...DEFAULT_PAYMENT_CONFIG.bkash, ...(cfg.bkash || {}) },
    nagad: { ...DEFAULT_PAYMENT_CONFIG.nagad, ...(cfg.nagad || {}) },
    rocket: { ...DEFAULT_PAYMENT_CONFIG.rocket, ...(cfg.rocket || {}) },
    sslcommerz: { ...DEFAULT_PAYMENT_CONFIG.sslcommerz, ...(cfg.sslcommerz || {}) },
  }
}

export const MFS_METHODS = [
  {
    key: 'bkash',
    label: 'bKash',
    accent: '#D12053',
    defaultInstructions: 'Send Money or Make Payment to the bKash number above, then enter your TrxID.',
  },
  {
    key: 'nagad',
    label: 'Nagad',
    accent: '#EE4023',
    defaultInstructions: 'Send Money to the Nagad number above, then enter your Transaction ID.',
  },
  {
    key: 'rocket',
    label: 'Rocket',
    accent: '#8C3494',
    defaultInstructions: 'Send Money to the Rocket number above, then enter your Transaction ID.',
  },
]

export const PAYMENT_METHOD_LABELS = {
  cod: 'Cash on Delivery',
  bkash: 'bKash',
  nagad: 'Nagad',
  rocket: 'Rocket',
  sslcommerz: 'SSLCommerz',
}

export const PAYMENT_STATUS_META = {
  pending: { label: 'Pending', badge: 'bg-[#E3D2B4] text-[#5B5347]' },
  pending_verification: { label: 'Pending Verification', badge: 'bg-amber-100 text-amber-800' },
  paid: { label: 'Paid', badge: 'bg-green-100 text-green-700' },
  failed: { label: 'Failed', badge: 'bg-red-100 text-red-700' },
}

export function maskCredential(value) {
  if (!value) return ''
  const str = String(value)
  if (str.length <= 4) return '•'.repeat(str.length)
  return `${'•'.repeat(Math.min(8, str.length - 4))}${str.slice(-4)}`
}

export function normalizeBdPhone(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits.slice(2)
  }
  return digits
}

export function isValidBdPhone(value) {
  const normalized = normalizeBdPhone(value)
  return /^01[3-9]\d{8}$/.test(normalized)
}

export const BANGLADESH_DISTRICTS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Bagerhat',
  'Bandarban',
  'Barguna',
  'Bhola',
  'Bogura',
  'Brahmanbaria',
  'Chandpur',
  'Chapainawabganj',
  'Chuadanga',
  'Cox\'s Bazar',
  'Cumilla',
  'Dinajpur',
  'Faridpur',
  'Feni',
  'Gaibandha',
  'Gazipur',
  'Gopalganj',
  'Habiganj',
  'Jamalpur',
  'Jashore',
  'Jhalokati',
  'Jhenaidah',
  'Joypurhat',
  'Khagrachhari',
  'Kishoreganj',
  'Kurigram',
  'Kushtia',
  'Lakshmipur',
  'Lalmonirhat',
  'Madaripur',
  'Magura',
  'Manikganj',
  'Meherpur',
  'Moulvibazar',
  'Munshiganj',
  'Naogaon',
  'Narail',
  'Narayanganj',
  'Narsingdi',
  'Natore',
  'Netrokona',
  'Nilphamari',
  'Noakhali',
  'Pabna',
  'Panchagarh',
  'Patuakhali',
  'Pirojpur',
  'Rajbari',
  'Rangamati',
  'Satkhira',
  'Shariatpur',
  'Sherpur',
  'Sirajganj',
  'Sunamganj',
  'Tangail',
  'Thakurgaon',
]
