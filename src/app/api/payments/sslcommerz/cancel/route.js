import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/supabase/server'
import {
  buildTrackRedirectUrl,
  finalizeFailedGatewayOutcome,
  getRequestOrigin,
  parseGatewayPayload,
  respondGatewayResult,
} from '@/utils/sslcommerz'

async function handleCancel(request) {
  const payload = await parseGatewayPayload(request)
  const supabase = createAdminClient()
  const outcome = await finalizeFailedGatewayOutcome({
    supabase,
    payload,
    reason: 'cancelled_by_customer',
    note: 'Online payment was cancelled by the customer at SSLCommerz gateway',
  })

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status })
  }

  const origin = getRequestOrigin(request)
  const redirectUrl = buildTrackRedirectUrl(origin, outcome.order, 'cancelled')
  return respondGatewayResult({
    request,
    redirectUrl,
    jsonBody: { ok: true, order: outcome.order },
  })
}

export async function POST(request) {
  return handleCancel(request)
}

export async function GET(request) {
  return handleCancel(request)
}
