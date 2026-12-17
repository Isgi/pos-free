import { describe, it, expect } from 'vitest';
import { can, invitableRoles, ROLES } from '../tgcloud/lib/permissions.js';
import { computeTotals, formatMoney, changeDue } from '../tgcloud/lib/money.js';
import { dayRange, localDate, localDateTime, previousDays, deviceTzOffset, zoneLabel } from '../tgcloud/lib/time.js';
import { receiptLines, receiptText } from '../tgcloud/lib/receipt.js';

describe('permissions', () => {
  const m = (role, status = 'active') => ({ role, status });
  it('matches the role matrix', () => {
    const matrix = {
      'store.update': ['owner'],
      'staff.manage': ['owner'],
      'staff.invite': ['owner', 'admin'],
      'catalog.write': ['owner', 'admin'],
      'report.read': ['owner', 'admin'],
      'sale.create': ['owner', 'admin', 'cashier'],
    };
    for (const [action, allowed] of Object.entries(matrix)) {
      for (const role of ROLES) expect(can(m(role), action), `${role} ${action}`).toBe(allowed.includes(role));
      expect(can(null, action)).toBe(false);
      expect(can(m('owner', 'inactive'), action)).toBe(false);
    }
  });
  it('limits invitable roles', () => {
    expect(invitableRoles(m('owner'))).toEqual(['admin', 'cashier']);
    expect(invitableRoles(m('admin'))).toEqual(['cashier']);
    expect(invitableRoles(m('cashier'))).toEqual([]);
  });
});

describe('money', () => {
  it('totals with a discount capped at the subtotal', () => {
    const lines = [{ unitPrice: 1500, quantity: 3 }, { unitPrice: 999, quantity: 0.5 }];
    expect(computeTotals(lines, 0)).toEqual({ subtotal: 5000, discount: 0, tax: 0, total: 5000 });
    expect(computeTotals(lines, 9999999).total).toBe(0);
    expect(computeTotals(lines, -5).discount).toBe(0);
    expect(changeDue(5000, 20000)).toBe(15000);
    expect(changeDue(5000, 1000)).toBe(0);
  });
  it('formats rupiah', () => {
    expect(formatMoney(0)).toBe('Rp 0');
    expect(formatMoney(1234567)).toBe('Rp 1.234.567');
    expect(formatMoney(-500)).toBe('-Rp 500');
  });
});

describe('time', () => {
  it('uses the local day boundary (WIB = UTC+7)', () => {
    const [start, end] = dayRange('2026-12-17', 420);
    expect(new Date(start * 1000).toISOString()).toBe('2026-12-16T17:00:00.000Z');
    expect(end - start).toBe(86400);
    expect(localDate(start, 420)).toBe('2026-12-17');
    expect(localDate(start - 1, 420)).toBe('2026-12-16');
    expect(localDateTime(start, 420)).toBe('2026-12-17 00:00');
    expect(previousDays('2026-03-02', 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02']);
    for (const bad of ['2026-13-01', '2026-02-31', '17-12-2026', '']) expect(() => dayRange(bad, 420), bad).toThrow(/real date/);
  });
});

describe('time zone detection', () => {
  it('reads the phone offset and names Indonesian zones', () => {
    expect(deviceTzOffset({ getTimezoneOffset: () => -420 })).toBe(420);
    expect(deviceTzOffset({ getTimezoneOffset: () => -480 })).toBe(480);
    expect(deviceTzOffset({ getTimezoneOffset: () => 900 })).toBe(-720); // clamped
    expect([420, 480, 540, 330, -300, 0].map(zoneLabel)).toEqual(['WIB', 'WITA', 'WIT', 'UTC+5:30', 'UTC-5', 'UTC+0']);
  });
});

describe('receipt', () => {
  const data = {
    store: { name: 'Toko Maju Jaya', address: 'Jl. Merdeka 1', currency: 'IDR', tzOffset: 420 },
    sale: { id: 1, receiptNumber: '20261217-0001', subtotal: 45000, discount: 5000, total: 40000, change: 10000, createdAt: 1797440400 },
    items: [{ productName: 'Nasi Goreng Spesial Pedas Level Lima', quantity: 3, unitPrice: 15000, subtotal: 45000 }],
    payments: [{ method: 'cash', amount: 50000 }],
    cashierName: 'Budi',
  };
  for (const width of [32, 48]) {
    it(`fits ${width} columns`, () => {
      const lines = receiptLines(data, width);
      for (const l of lines) expect(l.text.length, l.text).toBeLessThanOrEqual(width);
      const text = receiptText(lines, width);
      expect(text).toContain('TOTAL');
      expect(text).toContain('Rp 40.000');
      expect(text).toContain('Change');
      expect(text).toMatch(/Cash\s+Rp 50\.000/); // cash handed over, not the payment amount
    });
  }
});
