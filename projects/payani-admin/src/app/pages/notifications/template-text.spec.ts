import {
  missingPlaceholders,
  placeholdersIn,
  smsSegments,
  unknownPlaceholders,
} from './template-text';

describe('template text', () => {
  it('finds placeholders', () => {
    expect(placeholdersIn('Hi {{name}}, ref {{ reference }} {{name}}')).toEqual([
      'name',
      'reference',
    ]);
  });

  it('spots unknown and dropped placeholders', () => {
    expect(unknownPlaceholders('{{code}} {{oops}}', ['code', 'minutes'])).toEqual(['oops']);
    expect(missingPlaceholders('{{code}} in {{minutes}} min', '{{code}}')).toEqual(['minutes']);
  });

  it('counts SMS parts for English and Unicode text', () => {
    expect(smsSegments('')).toBe(0);
    expect(smsSegments('a'.repeat(160))).toBe(1);
    expect(smsSegments('a'.repeat(161))).toBe(2);
    expect(smsSegments('அ'.repeat(70))).toBe(1);
    expect(smsSegments('அ'.repeat(71))).toBe(2);
  });
});
