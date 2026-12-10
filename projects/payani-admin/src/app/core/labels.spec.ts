import { DaysOfWeek, TripStatus, TripType } from '@payani/shared/api/trip-api';
import {
  daysKeys,
  enumOptions,
  optionalTripTypeKey,
  toIsoDate,
  tripStatusSeverity,
} from './labels';

describe('labels', () => {
  it('names day sets', () => {
    expect(daysKeys(DaysOfWeek.Daily)).toEqual(['enums.days.Daily']);
    expect(daysKeys(DaysOfWeek.Weekend)).toEqual(['enums.days.Weekend']);
    expect(daysKeys(DaysOfWeek.Monday | DaysOfWeek.Friday)).toEqual([
      'enums.days.Monday',
      'enums.days.Friday',
    ]);
  });

  it('makes select options from a numeric enum', () => {
    expect(enumOptions(TripType, 'enums.tripType')).toEqual([
      { label: 'enums.tripType.Bus', value: 1 },
      { label: 'enums.tripType.SharedVan', value: 2 },
      { label: 'enums.tripType.PrivateHire', value: 3 },
      { label: 'enums.tripType.AirportTransfer', value: 4 },
    ]);
    expect(enumOptions(TripType, 'x', [TripType.Bus]).length).toBe(1);
  });

  it('uses "all trip types" for rules without a type', () => {
    expect(optionalTripTypeKey(undefined)).toBe('common.allTripTypes');
    expect(optionalTripTypeKey(TripType.SharedVan)).toBe('enums.tripType.SharedVan');
  });

  it('colours trip statuses', () => {
    expect(tripStatusSeverity(TripStatus.Cancelled)).toBe('danger');
    expect(tripStatusSeverity(TripStatus.Completed)).toBe('success');
  });

  it('formats a picked date without shifting it to UTC', () => {
    expect(toIsoDate(new Date(2026, 11, 31, 23, 30))).toBe('2026-12-31');
  });
});
