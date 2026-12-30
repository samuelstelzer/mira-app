export interface DamageBasis {
  current?: number;
  maximum?: number;
  temporary?: number;
}

export interface DamageDraft {
  basis: DamageBasis;
  amount: string;
}
