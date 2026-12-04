'use client'

import StorefrontRenderer from './StorefrontRenderer'

export default function StorefrontPreview({ shop, products, themeConfig }) {
  return (
    <div className="rounded-2xl border border-[#E3D2B4] overflow-hidden shadow-inner">
      <div className="max-h-[70vh] overflow-y-auto">
        <StorefrontRenderer
          shop={shop}
          products={products}
          themeConfig={themeConfig}
          fullHeight={false}
          isPreview={true}
        />
      </div>
    </div>
  )
}
