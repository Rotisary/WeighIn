import type { Crop } from '@/api/crops'
import type { Delivery, Farmer, FarmerPayment, FarmerTotals } from '@/api/farmers'
import type { Warehouse, WarehouseIntake } from '@/api/warehouses'

export function makeFarmer(overrides: Partial<Farmer> = {}): Farmer {
  return {
    id: 1,
    farmer_code: 'FARM-2026-00001',
    first_name: 'John',
    last_name: 'Okafor',
    full_name: 'John Okafor',
    phone_number: '+2348031234567',
    gender: 'MALE',
    state: 'Kaduna',
    lga: 'Zaria',
    address: 'Samaru community',
    is_active: true,
    created_at: '2026-11-02T08:00:00Z',
    updated_at: '2026-11-02T08:00:00Z',
    ...overrides,
  }
}

export function makeCrop(overrides: Partial<Crop> = {}): Crop {
  return {
    id: 1,
    name: 'Maize',
    category: 'Cereal',
    description: '',
    default_unit: 'KG',
    is_active: true,
    created_at: '2026-11-01T08:00:00Z',
    updated_at: '2026-11-01T08:00:00Z',
    ...overrides,
  }
}

export function makeDelivery(overrides: Partial<Delivery> = {}): Delivery {
  return {
    id: 1,
    delivery_reference: 'DEL-2026-00001',
    farmer: { id: 1, farmer_code: 'FARM-2026-00001', full_name: 'John Okafor', phone_number: '+2348031234567' },
    crop: { id: 1, name: 'Maize', default_unit: 'KG' },
    delivery_date: '2026-11-29',
    estimated_quantity: '4500.00',
    net_weight: '4500.00',
    unit: 'KG',
    delivery_location: 'Zaria collection centre',
    status: 'ACCEPTED',
    remarks: '',
    received_by: { id: 2, full_name: 'Samuel Ojo' },
    created_at: '2026-11-29T08:20:00Z',
    updated_at: '2026-11-29T16:03:00Z',
    ...overrides,
  } as Delivery
}

export function makePayment(overrides: Partial<FarmerPayment> = {}): FarmerPayment {
  return {
    id: 1,
    payment_reference: 'PAY-2026-00001',
    delivery_reference: 'DEL-2026-00001',
    farmer: { id: 1, farmer_code: 'FARM-2026-00001', full_name: 'John Okafor', phone_number: '+2348031234567' },
    accepted_quantity: '4500.00',
    price_per_unit: '500.00',
    total_amount: '2250000.00',
    status: 'PENDING',
    payment_date: null,
    remarks: '',
    created_by: { id: 3, full_name: 'Ada Admin' },
    created_at: '2026-11-30T09:00:00Z',
    updated_at: '2026-11-30T09:00:00Z',
    ...overrides,
  } as FarmerPayment
}

export function makeTotals(overrides: Partial<FarmerTotals> = {}): FarmerTotals {
  return {
    farmer: { id: 1, farmer_code: 'FARM-2026-00001', full_name: 'John Okafor', phone_number: '+2348031234567' },
    delivery_count: 3,
    quantity_supplied: '9500.00',
    quantity_accepted: '4500.00',
    payments: { pending_count: 1, pending_amount: '2250000.00', paid_count: 0, paid_amount: '0.00' },
    ...overrides,
  }
}

export function makeWarehouse(overrides: Partial<Warehouse> = {}): Warehouse {
  return {
    id: 1,
    name: 'Zaria Central Store',
    location: 'Zaria',
    description: '',
    is_active: true,
    created_at: '2026-11-01T08:00:00Z',
    updated_at: '2026-11-01T08:00:00Z',
    ...overrides,
  }
}

export function makeIntake(overrides: Partial<WarehouseIntake> = {}): WarehouseIntake {
  return {
    delivery_reference: 'DEL-2026-00001',
    delivery_status: 'STORED',
    farmer: { id: 1, farmer_code: 'FARM-2026-00001', full_name: 'John Okafor', phone_number: '+2348031234567' },
    crop: { id: 1, name: 'Maize', default_unit: 'KG' },
    warehouse: { id: 1, name: 'Zaria Central Store' },
    quantity_stored: '4500.00',
    unit: 'KG',
    stored_by: { id: 2, full_name: 'Samuel Ojo' },
    storage_date: '2026-11-30',
    remarks: '',
    created_at: '2026-11-30T10:00:00Z',
    ...overrides,
  } as WarehouseIntake
}
