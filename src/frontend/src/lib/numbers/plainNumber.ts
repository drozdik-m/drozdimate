// A file of its own, because it knows no language: code that every test loads can use it without the number format

/** A number for an input field or for the computer, such as a CSS value or an id: digits and a point, without separators */
export function plainNumber<Value extends number>(value: Value): `${Value}` {
  // String() gives exactly the text of the number, but its type says only `string`. Names of tags such as `h3` need the exact one
  return String(value) as `${Value}`;
}
