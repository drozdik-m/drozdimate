import type { ReactNode } from 'react';

declare const count: number;
declare const id: number | string;
declare const name: string;
declare const content: ReactNode;
declare const changed: Date;
declare const formatNumber: (value: number) => string;
declare const plainNumber: (value: number) => string;

declare function Card(props: { count: number; children?: ReactNode }): ReactNode;

export const InJsx = () => (
  <Card count={count}>
    {formatNumber(count)}
    {name}
    {content}
    {count > 1 && <b>{name}</b>}
    <p tabIndex={0}>{count > 1 ? 'many' : 'one'}</p>
  </Card>
);

export const texts = [
  `${formatNumber(count)} risks`,
  `heading-${plainNumber(count)}`,
  `${name} and ${name}`,
  'up to ' + formatNumber(count),
  String(id),
  changed.toLocaleString('en'),
  changed.toString(),
];

export const sums = [count + 1, count * 2, Number(name) + count];
