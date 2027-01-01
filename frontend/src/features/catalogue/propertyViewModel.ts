export type PropertyGap = {
  status: "unknown" | "absent" | "restricted" | "disputed" | "varies";
};
export type MeasuredValue = { value: number } | PropertyGap;
export interface EquipmentForm {
  name: { de: string; en: string };
  weightKg: MeasuredValue;
  costGoldPieces: MeasuredValue;
}
