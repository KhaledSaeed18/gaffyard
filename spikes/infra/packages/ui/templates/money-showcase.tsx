import { Money } from '@spike/ui/components/Money';

export default function MoneyShowcase() {
  return <Money value={{ amount: 125000, currency: 'USD' }} type="large" />;
}
