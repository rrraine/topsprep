/**
 * The Philippines' administrative regions, for the student's "Region" pick (Account › Profile and
 * onboarding) and the Benchmark tab's "My region" group. `code` is what `User.region` stores —
 * stable even if a label is reworded; `label` is what screens show.
 */
export const PH_REGIONS = [
  { code: 'NCR', label: 'National Capital Region (NCR)' },
  { code: 'CAR', label: 'Cordillera Administrative Region (CAR)' },
  { code: 'I', label: 'Region I – Ilocos Region' },
  { code: 'II', label: 'Region II – Cagayan Valley' },
  { code: 'III', label: 'Region III – Central Luzon' },
  { code: 'IV-A', label: 'Region IV-A – CALABARZON' },
  { code: 'MIMAROPA', label: 'MIMAROPA Region' },
  { code: 'V', label: 'Region V – Bicol Region' },
  { code: 'VI', label: 'Region VI – Western Visayas' },
  { code: 'NIR', label: 'Negros Island Region (NIR)' },
  { code: 'VII', label: 'Region VII – Central Visayas' },
  { code: 'VIII', label: 'Region VIII – Eastern Visayas' },
  { code: 'IX', label: 'Region IX – Zamboanga Peninsula' },
  { code: 'X', label: 'Region X – Northern Mindanao' },
  { code: 'XI', label: 'Region XI – Davao Region' },
  { code: 'XII', label: 'Region XII – SOCCSKSARGEN' },
  { code: 'XIII', label: 'Region XIII – Caraga' },
  { code: 'BARMM', label: 'Bangsamoro (BARMM)' },
] as const;

export type PhRegionCode = (typeof PH_REGIONS)[number]['code'];

export const PH_REGION_CODES: readonly PhRegionCode[] = PH_REGIONS.map((region) => region.code);

/** A region code's label, or `null` for an unknown/unset code. */
export function phRegionLabel(code: string | null | undefined): string | null {
  return PH_REGIONS.find((region) => region.code === code)?.label ?? null;
}

/** Longest school name the profile accepts. */
export const SCHOOL_NAME_MAX_LENGTH = 150;

/**
 * @description The form a school name is grouped by for the Benchmark tab's "My school": trimmed,
 * inner whitespace collapsed and lower-cased, so "Cebu Institute of Technology" and
 * " cebu institute  of technology" count as the same school.
 */
export function normalizeSchoolName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}
