export interface InventoryRowViewModel {
  id: string;
  code: string;
  quantity: number;
  name?: { de: string; en?: string };
}
