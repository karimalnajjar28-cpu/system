import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBuildingUnits, validateBuildingInput } from './buildingFactory';
import { Building } from '../types';

const sampleBuilding: Building = {
  id: 'b-test',
  name: 'برج الياسمين',
  address: 'شارع النصر',
  floors: 3,
  apartmentCount: 6,
  shopCount: 2,
  defaultSubscription: 150,
  currency: '₪',
  contactPhone: '0599000111',
  whatsappNumber: '0599000111',
  createdAt: '2026-12-31',
};

test('validateBuildingInput accepts valid input and rejects bad values', () => {
  assert.equal(
    validateBuildingInput({
      name: 'عمارة النور',
      floors: 4,
      apartmentCount: 12,
      shopCount: 2,
      defaultSubscription: 150,
    }),
    null
  );
  assert.ok(
    validateBuildingInput({
      name: 'أ',
      floors: 4,
      apartmentCount: 12,
      shopCount: 2,
      defaultSubscription: 150,
    })
  );
  assert.ok(
    validateBuildingInput({
      name: 'عمارة النور',
      floors: 0,
      apartmentCount: 12,
      shopCount: 2,
      defaultSubscription: 150,
    })
  );
});

test('generateBuildingUnits creates shops on floor 0 and apartments distributed across floors', () => {
  const units = generateBuildingUnits(sampleBuilding, { shopSubscription: 250 });
  assert.equal(units.length, 8);

  const shops = units.filter(u => u.type === 'shop');
  const apts = units.filter(u => u.type === 'apartment');

  assert.equal(shops.length, 2);
  assert.equal(apts.length, 6);
  assert.ok(shops.every(s => s.floor === 0 && s.monthlySubscription === 250 && s.status === 'vacant'));
  assert.deepEqual(
    apts.map(a => a.floor),
    [1, 1, 2, 2, 3, 3]
  );
  assert.ok(apts.every(a => a.monthlySubscription === 150 && a.buildingId === 'b-test'));
});
