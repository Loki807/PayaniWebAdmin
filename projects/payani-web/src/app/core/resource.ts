import { Resource } from '@angular/core';

/**
 * A resource's value, or undefined while it loads or after it failed. Reading value() of a failed resource throws,
 * so pages read through this and show the error from error() instead.
 */
export function ok<T>(resource: Resource<T>): T | undefined {
  return resource.hasValue() ? resource.value() : undefined;
}
