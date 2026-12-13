/**
 * Babel config for Jest: compiles pure-ESM packages (@nestjs/* v12)
 * to CommonJS so Jest's CJS runtime can require them.
 * TypeScript files are still handled by ts-jest (see jest.config.js).
 */
module.exports = {
  presets: [
    [
      '@babel/preset-env',
      {
        targets: { node: 'current' },
        modules: 'commonjs',
      },
    ],
  ],
};
