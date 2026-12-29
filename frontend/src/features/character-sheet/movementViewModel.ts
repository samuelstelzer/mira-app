export interface MovementViewModel {
  baseFeet: number;
  flyingFeet?: number;
  sources: {
    itemId: string;
    boots: boolean;
    active: boolean;
    feet: number;
  }[];
}
