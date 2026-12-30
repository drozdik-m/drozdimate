// Every line that ends with "reported" shows a number without the shared format. The test compares them with the findings

declare const count: number;
declare const missing: number | undefined;
declare const countFromApi: number | string;
declare const limits: { max: 1000 };

export const InJsx = () => (
  <>
    <p>{count}</p>{/* reported */}
    <p>{missing}</p>{/* reported */}
    <p>{countFromApi}</p>{/* reported */}
    <p>{count > 1 ? count : 'none'}</p>{/* reported */}
    <p>{count > 1 && count}</p>{/* reported */}
    {limits.max}{/* reported */}
  </>
);

export const texts = [
  `${count} risks`, // reported
  `${countFromApi} users`, // reported
  `up to ${limits.max}`, // reported
  'up to ' + count, // reported
  String(count), // reported
  count.toString(), // reported
  count.toFixed(1), // reported
  count.toPrecision(3), // reported
  count.toLocaleString('en'), // reported
  missing?.toFixed(1), // reported
  new Intl.NumberFormat('en').format(count), // reported
  Intl.NumberFormat('en').format(count), // reported
];
