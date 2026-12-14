import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/supabase/server'
import {
  buildTrackRedirectUrl,
  getRequestOrigin,
  parseGatewayPayload,
  respondGatewayResult,
  verifyAndFinalizeSuccess,
} from '@/utils/sslcommerz'

async function handleSuccess(request) {
  const payload = await parseGatewayPayload(request)
  const supabase = createAdminClient()
  const outcome = await verifyAndFinalizeSuccess({ supabase, payload })
  const origin = getRequestOrigin(request)

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status })
  }

  const redirectUrl = buildTrackRedirectUrl(origin, outcome.order, 'paid')
  return respondGatewayResult({
    request,
    redirectUrl,
    jsonBody: { ok: true, order: outcome.order },
  })
}

export async function POST(request) {
  return handleSuccess(request)
}

export async function GET(request) {
  return handleSuccess(request)
}
