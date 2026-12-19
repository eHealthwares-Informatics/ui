import { errorMessage, sanitizeHtml, toCsv } from './shared';

describe('documentation shared helpers', () => {
  it('serializes CSV with escaped quotes and preserves commas', () => {
    const csv = toCsv([
      ['ID', 'Title'],
      ['DOC-QA-042', 'Cleaning, "validated" suite'],
    ]);
    expect(csv).toBe('"ID","Title"\n"DOC-QA-042","Cleaning, ""validated"" suite"');
  });

  it('extracts API error messages from axios-shaped errors', () => {
    expect(
      errorMessage({
        response: { data: { message: 'Document is effective' } },
      })
    ).toBe('Document is effective');
    expect(
      errorMessage({
        response: { data: { message: ['Title required', 'Owner required'] } },
      })
    ).toBe('Title required, Owner required');
    expect(errorMessage(new Error('network down'))).toBe('network down');
    expect(errorMessage({})).toBe('Request failed');
  });

  it('sanitizes HTML while preserving comparison attributes', () => {
    const result = sanitizeHtml(
      '<p>Safe<script>alert(1)</script><span class="chg" data-chg="CHG-014">change</span></p>'
    ).__html;
    expect(result).not.toContain('<script');
    expect(result).toContain('data-chg="CHG-014"');
    expect(result).toContain('Safe');
  });
});
