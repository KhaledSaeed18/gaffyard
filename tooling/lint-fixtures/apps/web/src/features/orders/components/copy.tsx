import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';

export const metadata = {
  title: 'Orders', // expect: no-hardcoded-copy
  description: `All orders`, // expect: no-hardcoded-copy
};

export function Copy({ count, t }: { count: number; t: (key: string) => string }) {
  return (
    <>
      <Text>Orders</Text> {/* expect: no-hardcoded-copy */}
      <Text>طلبات</Text> {/* expect: no-hardcoded-copy */}
      <Text>{'Orders'}</Text> {/* expect: no-hardcoded-copy */}
      <Text>{`${count} orders`}</Text> {/* expect: no-hardcoded-copy */}
      <Text>{count + ' orders'}</Text> {/* expect: no-hardcoded-copy */}
      <Text>{count === 1 ? 'one' : t('many')}</Text> {/* expect: no-hardcoded-copy */}
      <Text>{count > 0 && 'Some'}</Text> {/* expect: no-hardcoded-copy */}
      <Text aria-label="Orders">{count}</Text> {/* expect: no-hardcoded-copy */}
      <Banner status="info" title="Saved" /> {/* expect: no-hardcoded-copy */}
      <Banner status="info" title={'Saved'} /> {/* expect: no-hardcoded-copy */}
      <Banner status="info" title={t('saved')} dismissLabel="Hide" /> {/* expect: no-hardcoded-copy */}
      <Banner status="info" title={t('saved')} description={t('hint')} dismissLabel={t('hide')} />
      <Card header="Text">{count}</Card> {/* expect: no-hardcoded-copy */}
      <Card subtitle="Text">{count}</Card> {/* expect: no-hardcoded-copy */}
      <Card subheading="Text">{count}</Card> {/* expect: no-hardcoded-copy */}
      <Card hint="Text">{count}</Card> {/* expect: no-hardcoded-copy */}
      <Card content="Text">{count}</Card> {/* expect: no-hardcoded-copy */}
      <Text>&nbsp;Orders</Text> {/* expect: no-hardcoded-copy */}
      <Text>&nbsp;</Text>
      <Text>&nbsp;&#xA0;&middot; {count}</Text>
      <img src="/gear.png" alt="" /> {/* expect: noImgElement */}
      <img src="/gear.png" alt="Gear" /> {/* expect: no-hardcoded-copy, noImgElement */}
      <Text type="supporting" weight="medium">
        {t('orders')} · {count}% (<Text>{`${count}/${count}`}</Text>)
      </Text>
    </>
  );
}
