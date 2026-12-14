import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/supabase/server'
import {
  createSimToken,
  getRequestOrigin,
  getSslCommerzEnv,
  isSimulatorEnabled,
  verifySimToken,
} from '@/utils/sslcommerz'

function phoneDigits(value) {
  const digits = String(value || '').replace(/\D/g, '')
  return digits.startsWith('8801') && digits.length === 13 ? digits.slice(2) : digits
}

export async function GET(request) {
  const orderId = new URL(request.url).searchParams.get('order_id')?.trim()
  if (!orderId) {
    return NextResponse.json({ error: 'order_id is required' }, { status: 400 })
  }

  const token = new URL(request.url).searchParams.get('token') || ''
  if (!verifySimToken(orderId, token)) {
    return NextResponse.json({ error: 'Invalid payment session.' }, { status: 403 })
  }
  const supabase = createAdminClient()
  const { data: ctx, error } = await supabase.rpc('get_gateway_order_context', {
    p_order_id: orderId,
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!ctx) {
    return NextResponse.json({ error: 'Gateway order not found' }, { status: 404 })
  }

  return NextResponse.json({ order: ctx })
}

export async function POST(request) {
  try {
    const body = await request.json()
    const orderId = String(body?.order_id || body?.orderId || '').trim()

    if (!orderId) {
      return NextResponse.json({ error: 'order_id is required.' }, { status: 400 })
    }

    const supabase = createAdminClient()
    const { data: ctx, error: ctxError } = await supabase.rpc(
      'get_gateway_order_context',
      { p_order_id: orderId }
    )

    if (ctxError) {
      return NextResponse.json(
        {
          error:
            ctxError.code === 'PGRST202'
              ? 'Payment gateway SQL migration (supabase_migration_v4_payment_gateway.sql) has not been executed yet in Supabase.'
              : ctxError.message,
        },
        { status: 500 }
      )
    }

    if (!ctx) {
      return NextResponse.json(
        { error: 'SSLCommerz order not found or shop is unpublished.' },
        { status: 404 }
      )
    }

    if (phoneDigits(body?.customer_phone || body?.phone) !== phoneDigits(ctx.customer_phone)) {
      return NextResponse.json({ error: 'Order verification failed.' }, { status: 403 })
    }

    if (ctx.status === 'cancelled') {
      return NextResponse.json(
        { error: 'Cannot pay for a cancelled order.' },
        { status: 400 }
      )
    }

    const origin = getRequestOrigin(request)

    if (ctx.payment_status === 'paid') {
      const trackUrl = new URL(`/shop/${ctx.shop_slug}/track`, origin)
      trackUrl.searchParams.set('orderId', ctx.order_id)
      trackUrl.searchParams.set('phone', ctx.customer_phone || '')
      trackUrl.searchParams.set('gateway', 'paid')
      return NextResponse.json({
        alreadyPaid: true,
        mode: 'completed',
        gatewayUrl: trackUrl.toString(),
      })
    }

    const env = getSslCommerzEnv()

    // Use real SSLCommerz Session API when credentials are present
    if (env.hasCredentials) {
      const params = new URLSearchParams({
        store_id: env.storeId,
        store_passwd: env.storePasswd,
        total_amount: String(Number(ctx.total_amount).toFixed(2)),
        currency: 'BDT',
        tran_id: ctx.order_id,
        success_url: `${origin}/api/payments/sslcommerz/success`,
        fail_url: `${origin}/api/payments/sslcommerz/fail`,
        cancel_url: `${origin}/api/payments/sslcommerz/cancel`,
        ipn_url: `${origin}/api/payments/sslcommerz/ipn`,
        shipping_method: 'Courier',
        product_name: `${ctx.shop_name} Order #${ctx.order_id.slice(0, 8)}`,
        product_category: 'Ecommerce',
        product_profile: 'general',
        cus_name: body?.customer_name || ctx.customer_name || 'Customer',
        cus_email: 'customer@bazarhq.local',
        cus_add1: ctx.delivery_address || 'Dhaka',
        cus_city: ctx.district || 'Dhaka',
        cus_country: 'Bangladesh',
        cus_phone: body?.customer_phone || ctx.customer_phone || '01700000000',
        ship_name: body?.customer_name || ctx.customer_name || 'Customer',
        ship_add1: ctx.delivery_address || 'Dhaka',
        ship_city: ctx.district || 'Dhaka',
        ship_country: 'Bangladesh',
        value_a: ctx.order_id,
        value_b: ctx.shop_slug,
      })

      const sslRes = await fetch(`${env.baseUrl}/gwprocess/v4/api.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
        cache: 'no-store',
      })

      const sslData = await sslRes.json()
      if (!sslRes.ok || sslData?.status !== 'SUCCESS' || !sslData?.GatewayPageURL) {
        return NextResponse.json(
          {
            error:
              sslData?.failedreason ||
              'SSLCommerz session initialization failed.',
          },
          { status: 502 }
        )
      }

      return NextResponse.json({
        mode: env.isLive ? 'live' : 'sandbox',
        gatewayUrl: sslData.GatewayPageURL,
        sessionkey: sslData.sessionkey || null,
      })
    }

    if (!isSimulatorEnabled()) {
      return NextResponse.json(
        { error: 'Online payment is temporarily unavailable.' },
        { status: 503 }
      )
    }

    // Explicit development-only simulator.
    const simToken = createSimToken(ctx.order_id)
    const simUrl = new URL('/checkout/gateway-sim', origin)
    simUrl.searchParams.set('order_id', ctx.order_id)
    simUrl.searchParams.set('token', simToken)

    return NextResponse.json({
      mode: 'simulator',
      gatewayUrl: `${simUrl.pathname}${simUrl.search}`,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unexpected error initializing payment.' },
      { status: 500 }
    )
  }
}
