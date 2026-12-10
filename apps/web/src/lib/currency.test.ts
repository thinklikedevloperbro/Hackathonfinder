import test from 'node:test';
import assert from 'node:assert/strict';

import { countryFromLanguages, countryFromTimeZone, currencyForCountry } from './currency';

test('time zones map to their country', () => {
  assert.equal(countryFromTimeZone('Asia/Kolkata'), 'IN');
  assert.equal(countryFromTimeZone('Asia/Calcutta'), 'IN');
  assert.equal(countryFromTimeZone('Europe/London'), 'GB');
  assert.equal(countryFromTimeZone('America/Los_Angeles'), 'US');
  assert.equal(countryFromTimeZone('Europe/Berlin'), 'DE');
  assert.equal(countryFromTimeZone('Asia/Dubai'), null);
  assert.equal(countryFromTimeZone(''), null);
  assert.equal(countryFromTimeZone(undefined), null);
});

test('an en-GB browser in India gets rupees once the time zone is checked first', () => {
  const country = countryFromTimeZone('Asia/Kolkata') ?? countryFromLanguages(['en-GB', 'en']);
  assert.equal(currencyForCountry(country), 'INR');
});

test('euro-area time zones give euros', () => {
  assert.equal(currencyForCountry(countryFromTimeZone('Europe/Paris')), 'EUR');
  assert.equal(currencyForCountry(countryFromTimeZone('Europe/Dublin')), 'EUR');
});
