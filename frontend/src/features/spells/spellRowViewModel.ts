export interface SpellRowViewModel {
  key: string;
  name: { de: string; en?: string } | { de?: never; en: string };
  className: { de: string; en?: string };
  edition: string;
  rank: number;
  prepared: boolean;
}
