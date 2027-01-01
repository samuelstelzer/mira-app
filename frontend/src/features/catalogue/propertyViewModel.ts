export type PropertyGap = {
  status: "unknown" | "absent" | "restricted" | "disputed" | "varies";
};
export type MeasuredValue = { value: number } | PropertyGap;
export interface DiceRoll {
  count: number;
  faces: 4 | 6 | 8 | 10 | 12 | 20 | 100;
  modifier: number;
}
export interface CreatureProfile {
  hitPoints: { fixed: MeasuredValue; roll: DiceRoll | PropertyGap };
  initiative: { fixed: MeasuredValue; modifier: MeasuredValue };
}
export interface EquipmentForm {
  name: { de: string; en: string };
  weightKg: MeasuredValue;
  costGoldPieces: MeasuredValue;
}
