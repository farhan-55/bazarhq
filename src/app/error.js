'use client'

import Link from 'next/link'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default function ErrorPage({ error, reset }) {
  return (
    <div className="min-h-screen bg-[#F6EDE0] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] shadow-warm-lg p-8 text-center">
        <span className="w-12 h-12 rounded-2xl bg-[#A6472F]/10 text-[#A6472F] flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6" />
        </span>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#8A7C63] font-semibold mb-2">
          Something Went Wrong
        </p>
        <h1 className="font-display text-2xl font-semibold text-[#241F1C] mb-2">
          Unexpected application error
        </h1>
        <p className="text-sm text-[#6B6055] mb-6 leading-relaxed">
          {error?.message || 'An unexpected error occurred while loading this page.'}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset?.()}
            className="btn-tactile w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#A6472F] hover:bg-[#84331F] text-[#FFFDF9] text-sm font-semibold px-5 py-2.5 rounded-xl shadow-warm-sm cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try again</span>
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center bg-[#FBF6EC] border border-[#E4D3B6] text-[#241F1C] text-sm font-medium px-5 py-2.5 rounded-xl hover:border-[#A6472F]"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  )
}
