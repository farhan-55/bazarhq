import { normalizeVariants, computeVariantsTotalStock } from './products'

export function escapeCsvField(value) {
  if (value === null || value === undefined) return ''
  let str = typeof value === 'object' ? JSON.stringify(value) : String(value)
  if (/^[=+\-@]/.test(str)) str = `'${str}`
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function toCsvString(headers, rows) {
  const headerLine = headers.map(escapeCsvField).join(',')
  const bodyLines = rows.map((row) =>
    headers.map((h) => escapeCsvField(row[h])).join(',')
  )
  return [headerLine, ...bodyLines].join('\r\n')
}

export function downloadCsv(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function parseCsvText(text) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  const input = String(text || '').replace(/^\uFEFF/, '')

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    const next = input[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\r' && next === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      i++
    } else if (ch === '\n' || ch === '\r') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''))
}

const ALLOWED_STATUSES = new Set(['active', 'draft', 'archived'])

export function validateImportedProductsCsv(csvText) {
  const parsed = parseCsvText(csvText)
  if (parsed.length < 2) {
    return {
      validRows: [],
      errors: ['CSV must include a header row and at least one product row.'],
    }
  }

  const headers = parsed[0].map((h) => h.trim().toLowerCase())
  if (!headers.includes('name') || !headers.includes('price')) {
    return {
      validRows: [],
      errors: ['CSV header must include at least "name" and "price" columns.'],
    }
  }

  const validRows = []
  const errors = []

  for (let r = 1; r < parsed.length; r++) {
    const rawRow = parsed[r]
    const record = {}
    headers.forEach((h, idx) => {
      record[h] = (rawRow[idx] ?? '').trim()
    })

    const rowNum = r + 1
    if (!record.name) {
      errors.push(`Row ${rowNum}: Missing product name.`)
      continue
    }

    const price = Number(record.price)
    if (record.price === '' || Number.isNaN(price) || price < 0) {
      errors.push(`Row ${rowNum} (${record.name}): Invalid price "${record.price}".`)
      continue
    }

    let compareAtPrice = null
    if (record.compare_at_price) {
      const cap = Number(record.compare_at_price)
      if (Number.isNaN(cap) || cap < 0) {
        errors.push(
          `Row ${rowNum} (${record.name}): Invalid compare_at_price "${record.compare_at_price}".`
        )
        continue
      }
      compareAtPrice = cap
    }

    let stockQuantity = 0
    if (record.stock_quantity !== undefined && record.stock_quantity !== '') {
      const parsedStock = Number(record.stock_quantity)
      if (!Number.isInteger(parsedStock) || parsedStock < 0) {
        errors.push(
          `Row ${rowNum} (${record.name}): Invalid stock_quantity "${record.stock_quantity}".`
        )
        continue
      }
      stockQuantity = parsedStock
    }

    let lowStockThreshold = 5
    if (record.low_stock_threshold !== undefined && record.low_stock_threshold !== '') {
      const parsedThresh = Number(record.low_stock_threshold)
      if (!Number.isInteger(parsedThresh) || parsedThresh < 0) {
        errors.push(
          `Row ${rowNum} (${record.name}): Invalid low_stock_threshold "${record.low_stock_threshold}".`
        )
        continue
      }
      lowStockThreshold = parsedThresh
    }

    const status = (record.status || 'active').toLowerCase()
    if (!ALLOWED_STATUSES.has(status)) {
      errors.push(
        `Row ${rowNum} (${record.name}): Status must be active, draft, or archived.`
      )
      continue
    }

    let variants = []
    if (record.variants) {
      try {
        variants = normalizeVariants(JSON.parse(record.variants))
      } catch {
        errors.push(`Row ${rowNum} (${record.name}): Invalid variants JSON.`)
        continue
      }
    }

    const variantStock = computeVariantsTotalStock(variants)
    const finalStock = variantStock !== null ? variantStock : stockQuantity

    validRows.push({
      name: record.name,
      description: record.description || '',
      price,
      compare_at_price: compareAtPrice,
      category: record.category || '',
      stock_quantity: finalStock,
      low_stock_threshold: lowStockThreshold,
      status,
      image_url: record.image_url || null,
      variants,
    })
  }

  return { validRows, errors }
}
