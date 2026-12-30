import ts from 'typescript';

const numberMethods = new Set(['toString', 'toFixed', 'toPrecision', 'toLocaleString']);

/** The parts of a type that can be shown. Nothing is shown of `false`, `null` and `undefined` */
const partsOf = (type, checker) => {
  const known = checker.getBaseConstraintOfType(type) ?? type;
  const parts = known.isUnion() ? known.types : [known];
  return parts.filter((part) => !(part.flags & (ts.TypeFlags.BooleanLike | ts.TypeFlags.Null | ts.TypeFlags.Undefined | ts.TypeFlags.Void)));
};

const isNumber = (part) => Boolean(part.flags & ts.TypeFlags.NumberLike);
const isText = (part) => Boolean(part.flags & ts.TypeFlags.StringLike);

/**
 * Reports numbers that people would read without the number format of the app.
 * It needs type information, because `{count}` alone does not say that it is a number.
 * It cannot see digits that are written into a text.
 */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Numbers are shown with formatNumber' },
    schema: [],
    messages: {
      plainNumber:
        'Show a number with formatNumber from "@/lib/numbers". Where no person reads it, as in an id, a CSS value or an input field, use plainNumber.',
      ownFormat: 'Only "@/lib/numbers" knows the number format. Use formatNumber.',
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    const checker = services.program.getTypeChecker();
    const partsAt = (node) => partsOf(services.getTypeAtLocation(node), checker);

    /** A number, or a number or text as the API sends some counts. Content of other kinds, such as ReactNode, is not judged */
    const canBeNumber = (node) => {
      const parts = partsAt(node);
      return parts.some(isNumber) && parts.every((part) => isNumber(part) || isText(part));
    };
    /** Never a text: String(id) often reads ids that can be both */
    const isAlwaysNumber = (node) => {
      const parts = partsAt(node);
      return parts.length > 0 && parts.every(isNumber);
    };
    const report = (node, messageId = 'plainNumber') => context.report({ node, messageId });

    const isIntlNumberFormat = (callee) =>
      callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.object.name === 'Intl' && callee.property.name === 'NumberFormat';

    return {
      ':matches(JSXElement, JSXFragment) > JSXExpressionContainer'({ expression }) {
        if (expression.type !== 'JSXEmptyExpression' && canBeNumber(expression)) {
          report(expression);
        }
      },
      TemplateLiteral(node) {
        if (node.parent.type !== 'TaggedTemplateExpression') {
          node.expressions.filter(canBeNumber).forEach((expression) => report(expression));
        }
      },
      'BinaryExpression[operator="+"]'({ left, right }) {
        for (const [side, other] of [[left, right], [right, left]]) {
          if (isAlwaysNumber(side) && partsAt(other).some(isText)) {
            report(side);
          }
        }
      },
      NewExpression(node) {
        if (isIntlNumberFormat(node.callee)) {
          report(node, 'ownFormat');
        }
      },
      CallExpression(node) {
        const { callee } = node;
        if (isIntlNumberFormat(callee)) {
          report(node, 'ownFormat');
        } else if (callee.type === 'Identifier' && callee.name === 'String' && node.arguments.length === 1 && isAlwaysNumber(node.arguments[0])) {
          report(node);
        } else if (callee.type === 'MemberExpression' && numberMethods.has(callee.property.name) && isAlwaysNumber(callee.object)) {
          report(node);
        }
      },
    };
  },
};
