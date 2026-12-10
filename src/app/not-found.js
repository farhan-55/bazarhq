import Link from 'next/link'
import { ArrowLeft, Store } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F6EDE0] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] shadow-warm-lg p-8 text-center">
        <span className="w-12 h-12 rounded-2xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center mx-auto mb-4">
          <Store className="w-6 h-6" />
        </span>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A7C63] font-semibold mb-2">
          404 · Page Not Found
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#241F1C] mb-2">
          We couldn&apos;t find that page
        </h1>
        <p className="text-sm text-[#6B6055] mb-6 leading-relaxed">
          The storefront or page you requested may have been moved, unpublished, or the link may be incorrect.
        </p>
        <Link
          href="/"
          className="btn-tactile inline-flex items-center justify-center gap-2 bg-[#A6472F] hover:bg-[#84331F] text-[#FFFDF9] text-sm font-semibold px-6 py-3 rounded-xl shadow-warm-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to BazarHQ</span>
        </Link>
      </div>
    </div>
  )
}
