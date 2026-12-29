export type OrderEmailLine = {
  name: string;
  category: string;
  quantity: number;
  unitAmount: number;
  options?: Record<string, unknown>;
};

export type OrderDeliveryDetails = {
  receiverName?: string;
  sender?: string;
  senderWhatsappNumber?: string;
  receiverWhatsappNumber?: string;
  whatsappNumber?: string;
  country?: string;
  address?: string;
  apartment?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  note?: string;
};

export const money = (amount: number, currency = 'NGN') =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency, minimumFractionDigits: 0 }).format(amount);

// Product options to show on a receipt, in display order.
const OPTION_LABELS: [key: string, label: string][] = [
  ['mobileNumber', 'Mobile number'],
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['imei', 'IMEI'],
  ['eid', 'EID'],
  ['zipCode', 'ZIP code'],
  ['email', 'Email'],
  ['clothingSize', 'Clothing size'],
  ['shoeSize', 'Shoe size'],
  ['ringSize', 'Ring size'],
  ['customizationText', 'Custom text'],
];

export function optionsText(options: Record<string, unknown> = {}) {
  const values: string[] = [];
  if (options.tmobileRefillUsd) values.push(`T-Mobile refill: $${String(options.tmobileRefillUsd)} USD`);
  for (const [key, label] of OPTION_LABELS) {
    if (options[key]) values.push(`${label}: ${String(options[key])}`);
  }
  if (options.customizationImagePath) values.push('Custom image uploaded');
  return values;
}
