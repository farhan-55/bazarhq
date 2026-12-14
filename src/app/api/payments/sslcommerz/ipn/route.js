import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/supabase/server'
import {
  finalizeFailedGatewayOutcome,
  parseGatewayPayload,
  verifyAndFinalizeSuccess,
} from '@/utils/sslcommerz'

export async function POST(request) {
  const payload = await parseGatewayPayload(request)
  const supabase = createAdminClient()
  const ipnStatus = String(payload?.status || '').toUpperCase()

  if (ipnStatus === 'FAILED' || ipnStatus === 'CANCELLED') {
    const failedOutcome = await finalizeFailedGatewayOutcome({
      supabase,
      payload,
      reason: `ipn_${ipnStatus.toLowerCase()}`,
      note: `SSLCommerz IPN reported status: ${ipnStatus}`,
    })
    return NextResponse.json(
      failedOutcome.ok
        ? { ok: true, payment_status: failedOutcome.order.payment_status }
        : { ok: false, error: failedOutcome.error },
      { status: failedOutcome.status }
    )
  }

  const outcome = await verifyAndFinalizeSuccess({ supabase, payload })
  if (!outcome.ok) {
    return NextResponse.json({ ok: false, error: outcome.error }, { status: outcome.status })
  }

  return NextResponse.json({
    ok: true,
    payment_status: outcome.order.payment_status,
    transaction_id: outcome.order.transaction_id,
  })
}
