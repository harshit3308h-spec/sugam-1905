import { describe, it, expect } from 'vitest';
import {
  parseHashRoute,
  isValidIndianMobile,
  maskPhone,
  isSameMobileLast4,
  buildVoiceShareUrl,
  buildCertificateVerifyUrl,
  createSecureTicketId,
  escapeCsvCell,
} from '../utils/shareLink';
import { isValidPincode, getBlocksForDistrict, getSlaStatus } from '../data/uttarakhandLocations';

describe('shareLink & routing helpers', () => {
  it('parses home, portals, voice with lang, care, and cert routes', () => {
    expect(parseHashRoute('')).toEqual({ page: 'home', lang: null, certId: null });
    expect(parseHashRoute('#portals')).toEqual({ page: 'portals', lang: null, certId: null });
    expect(parseHashRoute('#voice?lang=gar')).toEqual({ page: 'voice', lang: 'gar', certId: null });
    expect(parseHashRoute('#voice')).toEqual({ page: 'voice', lang: null, certId: null });
    expect(parseHashRoute('#care')).toEqual({ page: 'care', lang: null, certId: null });
    expect(parseHashRoute('#live')).toEqual({ page: 'live', lang: null, certId: null });
    expect(parseHashRoute('#cert?id=uk-cert-2026-7741')).toEqual({
      page: 'home',
      lang: null,
      certId: 'UK-CERT-2026-7741',
    });
  });

  it('validates Indian mobile numbers starting with 6-9', () => {
    expect(isValidIndianMobile('9876543210')).toBe(true);
    expect(isValidIndianMobile('6000000000')).toBe(true);
    expect(isValidIndianMobile('5876543210')).toBe(false);
    expect(isValidIndianMobile('12345')).toBe(false);
  });

  it('masks phone numbers and verifies last 4 digits', () => {
    expect(maskPhone('9876543210')).toBe('+91 ••••• •3210');
    expect(isSameMobileLast4('9876543210', '3210')).toBe(true);
    expect(isSameMobileLast4('9876543210', '9999')).toBe(false);
  });

  it('builds localized voice and certificate share URLs', () => {
    expect(buildVoiceShareUrl('kum')).toContain('#voice?lang=kum');
    expect(buildVoiceShareUrl('invalid')).toContain('#voice?lang=hi');
    expect(buildCertificateVerifyUrl('uk-cert-2026-7741')).toContain('#cert?id=UK-CERT-2026-7741');
  });

  it('generates unique non-sequential CSPRNG ticket IDs', () => {
    const ids = new Set();
    const existing = [];
    for (let i = 0; i < 50; i += 1) {
      const id = createSecureTicketId('V', existing);
      expect(id).toMatch(/^UK-1905-\d{4}-V[2-9A-HJ-NP-Z]{6}$/);
      expect(ids.has(id)).toBe(false);
      ids.add(id);
      existing.push({ id });
    }
  });

  it('neutralizes spreadsheet formula injection in CSV export cells', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('+919876543210')).toBe("'+919876543210");
    expect(escapeCsvCell('-danger')).toBe("'-danger");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeCsvCell('Normal, Text')).toBe('"Normal, Text"');
  });
});

describe('uttarakhandLocations helpers', () => {
  it('provides complete 6 development blocks for Uttarkashi', () => {
    expect(getBlocksForDistrict('Uttarkashi')).toHaveLength(6);
  });

  it('validates optional 6-digit PIN codes', () => {
    expect(isValidPincode('')).toBe(true);
    expect(isValidPincode('249193')).toBe(true);
    expect(isValidPincode('2491')).toBe(false);
  });

  it('computes SLA status accurately', () => {
    const past = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    expect(getSlaStatus(past, 2).state).toBe('overdue');
    expect(getSlaStatus(past, 4).state).toBe('resolved');
  });
});
