'use client'

import { createContext, useContext, useState, useCallback, useSyncExternalStore } from 'react'

const StorefrontContext = createContext({
  searchQuery: '',
  setSearchQuery: () => {},
  selectedCategory: null,
  setSelectedCategory: () => {},
  clearFilters: () => {},
  cartCount: 0,
})

function readCartCount(slug) {
  if (!slug || typeof window === 'undefined') return 0
  try {
    const items = JSON.parse(localStorage.getItem(`cart_${slug}`) || '[]')
    if (!Array.isArray(items)) return 0
    return items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0)
  } catch {
    return 0
  }
}

export function StorefrontProvider({ slug, isPreview = false, children }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(null)

  const subscribeCart = useCallback(
    (callback) => {
      if (isPreview || !slug || typeof window === 'undefined') return () => {}

      const handleStorage = (e) => {
        if (!e.key || e.key === `cart_${slug}`) {
          callback()
        }
      }

      window.addEventListener('storage', handleStorage)
      window.addEventListener('focus', callback)
      window.addEventListener('pageshow', callback)
      window.addEventListener('bazarhq-cart-updated', callback)

      return () => {
        window.removeEventListener('storage', handleStorage)
        window.removeEventListener('focus', callback)
        window.removeEventListener('pageshow', callback)
        window.removeEventListener('bazarhq-cart-updated', callback)
      }
    },
    [slug, isPreview]
  )

  const getCartSnapshot = useCallback(
    () => (isPreview || !slug ? 0 : readCartCount(slug)),
    [slug, isPreview]
  )

  const cartCount = useSyncExternalStore(subscribeCart, getCartSnapshot, () => 0)

  const clearFilters = useCallback(() => {
    setSearchQuery('')
    setSelectedCategory(null)
  }, [])

  return (
    <StorefrontContext.Provider
      value={{
        searchQuery,
        setSearchQuery,
        selectedCategory,
        setSelectedCategory,
        clearFilters,
        cartCount,
      }}
    >
      {children}
    </StorefrontContext.Provider>
  )
}

export function useStorefront() {
  return useContext(StorefrontContext)
}
