export type SheetPageViewModel =
  | "overview"
  | "spells"
  | {
      spellId: string;
      classId?: string;
      acquisitionId?: string;
      grantKey: string;
      sourceStep?: number;
    };
