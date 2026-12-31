import { Building, Unit } from '../types';

export interface BuildingValidationInput {
  name: string;
  floors: number;
  apartmentCount: number;
  shopCount: number;
  defaultSubscription: number;
}

export function validateBuildingInput(input: BuildingValidationInput): string | null {
  if (!input.name || input.name.trim().length < 2) {
    return 'يرجى إدخال اسم واضح للمبنى (حرفان على الأقل).';
  }
  if (!Number.isFinite(input.floors) || input.floors < 1 || input.floors > 100) {
    return 'عدد الطوابق يجب أن يكون بين 1 و 100.';
  }
  if (!Number.isFinite(input.apartmentCount) || input.apartmentCount < 0 || input.apartmentCount > 500) {
    return 'عدد الشقق يجب أن يكون بين 0 و 500.';
  }
  if (!Number.isFinite(input.shopCount) || input.shopCount < 0 || input.shopCount > 200) {
    return 'عدد المحلات يجب أن يكون بين 0 و 200.';
  }
  if (!Number.isFinite(input.defaultSubscription) || input.defaultSubscription < 0) {
    return 'قيمة الاشتراك الشهري يجب أن تكون صفراً أو أكثر.';
  }
  return null;
}

/**
 * Generates initial apartment and shop units for a newly created building.
 * Shops are placed on floor 0; apartments are distributed across floors 1..building.floors.
 */
export function generateBuildingUnits(
  building: Building,
  options?: { shopSubscription?: number }
): Unit[] {
  const units: Unit[] = [];
  const floors = Math.max(1, Math.floor(building.floors || 1));
  const aptCount = Math.max(0, Math.floor(building.apartmentCount || 0));
  const shopCount = Math.max(0, Math.floor(building.shopCount || 0));
  const aptSub = Math.max(0, Number(building.defaultSubscription) || 0);
  const shopSub =
    options?.shopSubscription !== undefined && Number.isFinite(options.shopSubscription)
      ? Math.max(0, Number(options.shopSubscription))
      : aptSub;

  for (let i = 1; i <= shopCount; i++) {
    units.push({
      id: `u-${building.id}-s${i}`,
      buildingId: building.id,
      unitNumber: `محل ${i}`,
      floor: 0,
      type: 'shop',
      status: 'vacant',
      monthlySubscription: shopSub,
    });
  }

  const perFloor = aptCount > 0 ? Math.ceil(aptCount / floors) : 0;
  for (let i = 1; i <= aptCount; i++) {
    const floor = Math.min(floors, Math.floor((i - 1) / Math.max(1, perFloor)) + 1);
    units.push({
      id: `u-${building.id}-a${i}`,
      buildingId: building.id,
      unitNumber: `شقة ${i}`,
      floor,
      type: 'apartment',
      status: 'vacant',
      monthlySubscription: aptSub,
    });
  }

  return units;
}
