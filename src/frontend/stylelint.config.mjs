/**
 * Style guards from research R-14.
 * Every .scss file and the Keycloak theme CSS: no px, no !important, nesting <= 3.
 * Component modules additionally may not hold raw colors, sizes, durations, fonts or shadows:
 * those values come from tokens and mixins.
 */

/** @type {import('stylelint').Config} */
export default {
  extends: ['stylelint-config-standard-scss'],
  rules: {
    'unit-disallowed-list': ['px'],
    'declaration-no-important': true,
    'max-nesting-depth': 3,
    'selector-max-compound-selectors': 3,
    // Base UI part names are PascalCase (.Root, .Thumb), modifiers camelCase (.fullWidth)
    'selector-class-pattern': [
      '^[a-zA-Z][a-zA-Z0-9]*$',
      { message: 'Use a PascalCase part name or a camelCase modifier' },
    ],
    // Palette hex values stay six-digit so they match data-model.md
    'color-hex-length': 'long',
    // A leading underscore is Sass's marker for module-private members
    'scss/dollar-variable-pattern': '^_?[a-z][a-z0-9]*(-[a-z0-9]+)*$',
    'scss/at-function-pattern': '^_?[a-z][a-z0-9]*(-[a-z0-9]+)*$',
  },
  overrides: [
    {
      // The Keycloak login theme styles Keycloak's own markup (PatternFly classes, #kc-* ids).
      // The px ban and the rest of the top-level rules still apply.
      files: ['../Drozdimate.AppHost/keycloak/themes/**/*.css'],
      rules: {
        'selector-class-pattern': null,
        'selector-max-compound-selectors': null,
        'selector-id-pattern': null,
        // PatternFly's variables are camel-cased (--pf-v5-global--BackgroundColor--100)
        'custom-property-pattern': null,
      },
    },
    {
      files: ['src/components/**/*.module.scss'],
      rules: {
        'color-no-hex': true,
        'color-named': 'never',
        'function-disallowed-list': [
          'rgb',
          'rgba',
          'hsl',
          'hsla',
          'hwb',
          'lab',
          'lch',
          'oklab',
          'oklch',
          'color',
        ],
        'unit-disallowed-list': ['px', 'rem', 'em', 'ms', 's'],
        'declaration-property-value-allowed-list': {
          'font-family': ['/^var\\(/', 'inherit'],
          'box-shadow': ['/^var\\(/', 'inherit', 'none'],
        },
        'declaration-property-value-disallowed-list': {
          '/.*/': ['/var\\(--palette-/'],
        },
      },
    },
  ],
};
