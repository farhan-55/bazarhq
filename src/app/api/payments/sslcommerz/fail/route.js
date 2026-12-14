import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/supabase/server'
import {
  buildTrackRedirectUrl,
  finalizeFailedGatewayOutcome,
  getRequestOrigin,
  parseGatewayPayload,
  respondGatewayResult,
} from '@/utils/sslcommerz'

async function handleFail(request) {
  const payload = await parseGatewayPayload(request)
  const supabase = createAdminClient()
  const outcome = await finalizeFailedGatewayOutcome({
    supabase,
    payload,
    reason: 'gateway_failed',
    note: payload?.error
      ? `Online payment failed: ${payload.error}`
      : 'Online payment failed at SSLCommerz gateway',
  })

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status })
  }

  const origin = getRequestOrigin(request)
  const redirectUrl = buildTrackRedirectUrl(origin, outcome.order, 'failed')
  return respondGatewayResult({
    request,
    redirectUrl,
    jsonBody: { ok: true, order: outcome.order },
  })
}

export async function POST(request) {
  return handleFail(request)
}

export async function GET(request) {
  return handleFail(request)
}
