import { Pipe, PipeTransform } from '@angular/core';
import { formatDate, formatDateTime, formatIsoDate, formatMoney, formatTime } from '../core/format';

/** {{ amount | money: currency }} gives "LKR 1,250.00". */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amount: number | null | undefined, currency = 'LKR'): string {
    return amount === null || amount === undefined ? '' : formatMoney(amount, currency);
  }
}

/** {{ utc | lk: 'time' : lang }}: a UTC time shown in Sri Lanka time in the chosen language. */
@Pipe({ name: 'lk' })
export class LkDatePipe implements PipeTransform {
  transform(
    iso: string | null | undefined,
    part: 'date' | 'time' | 'datetime' | 'day',
    language: string,
  ): string {
    if (!iso) {
      return '';
    }
    switch (part) {
      case 'date':
        return formatDate(iso, language);
      case 'time':
        return formatTime(iso, language);
      case 'datetime':
        return formatDateTime(iso, language);
      case 'day':
        return formatIsoDate(iso, language);
    }
  }
}
