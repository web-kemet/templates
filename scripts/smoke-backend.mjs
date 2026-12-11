import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const accounts = JSON.parse(readFileSync(resolve(root, '.local/accounts.json'), 'utf8'))
const base = process.env.SMOKE_API_URL || 'http://127.0.0.1:9000'
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Demo credentials may only be sent to a local test API')
async function request(path, { method = 'GET', body, headers = {}, status = 200 } = {}) {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined })
  const text = await res.text()
  assert.equal(res.status, status, `${method} ${path}: ${res.status} ${text.slice(0, 400)}`)
  if (!text || text === 'OK') return text
  return JSON.parse(text)
}
await request('/health')
await request('/admin/products', { status: 401 })
await request('/auth/user/emailpass', { method: 'POST', body: { email: accounts.admin.email, password: 'deliberately-incorrect-password' }, status: 401 })
const { token } = await request('/auth/user/emailpass', { method: 'POST', body: accounts.admin })
const admin = { Authorization: `Bearer ${token}` }
const keys = await request('/admin/api-keys?type=publishable', { headers: admin })
const key = keys.api_keys.find(k => k.title === 'bubbles development')
assert.ok(key?.token, 'Missing seeded publishable key')
const store = { 'x-publishable-api-key': key.token }
await request('/store/products', { status: 400 })
const catalog = await request('/store/products?limit=100&fields=*variants,+metadata', { headers: store })
assert.equal(catalog.products.filter(p => p.handle.startsWith('bubbles-')).length, 12)
assert.ok(catalog.products.every(p => p.title && p.metadata.title_en))
const regions = await request('/store/regions', { headers: store })
assert.equal(regions.regions.length, 3)
const region = regions.regions.find(r => r.currency_code === 'sar')
const { cart } = await request('/store/carts', { method: 'POST', headers: store, body: { region_id: region.id } })
const variant = catalog.products[0].variants[0]
await request(`/store/carts/${cart.id}/line-items`, { method: 'POST', headers: store, body: { variant_id: variant.id, quantity: 101 }, status: 400 })
const added = await request(`/store/carts/${cart.id}/line-items`, { method: 'POST', headers: store, body: { variant_id: variant.id, quantity: 2 } })
assert.equal(added.cart.items[0].quantity, 2)
await request(`/store/carts/${cart.id}`, { method: 'POST', headers: store, body: { email: accounts.customer.email, shipping_address: { first_name: 'Demo', last_name: 'Customer', address_1: 'Development address', city: 'Riyadh', country_code: 'sa', postal_code: '12345' } } })
const options = await request(`/store/shipping-options?cart_id=${cart.id}`, { headers: store })
assert.ok(options.shipping_options.length > 0)
const shipped = await request(`/store/carts/${cart.id}/shipping-methods`, { method: 'POST', headers: store, body: { option_id: options.shipping_options[0].id } })
assert.equal(shipped.cart.shipping_subtotal, 15)
await request(`/store/carts/${cart.id}/taxes`, { method: 'POST', headers: store })
const taxed = await request(`/store/carts/${cart.id}`, { headers: store })
assert.equal(taxed.cart.tax_total, taxed.cart.subtotal * 0.15)
assert.equal(taxed.cart.shipping_tax_total, 2.25)
const discounted = await request(`/store/carts/${cart.id}`, { method: 'POST', headers: store, body: { promo_codes: ['WELCOME10'] } })
assert.ok(discounted.cart.discount_total > 0)
const { token: customerToken } = await request('/auth/customer/emailpass', { method: 'POST', body: accounts.customer })
const { customer } = await request('/store/customers/me', { headers: { ...store, Authorization: `Bearer ${customerToken}` } })
assert.equal(customer.email, accounts.customer.email)
const customers = await request('/admin/customers', { headers: admin })
assert.ok(customers.customers.some(c => c.email === accounts.customer.email))
const orders = await request('/admin/orders', { headers: admin })
assert.ok(Array.isArray(orders.orders))
const inventory = await request('/admin/inventory-items?limit=100&fields=*location_levels', { headers: admin })
assert.equal(inventory.inventory_items.filter(i => i.sku?.startsWith('BUB-')).length, 24)
assert.ok(inventory.inventory_items.every(i => i.location_levels.some(l => l.stocked_quantity === 100)))
console.log('PASS: health, auth guards, 12 bilingual Store API products, 3 regions, cart/inventory, shipping, 15% VAT, promotion, customer login, Admin customers/orders/inventory.')
console.log('No payment or order completion attempted. Test creates a development cart; it does not reserve stock or charge money.')
