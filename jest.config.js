export default {
  preset: "ts-jest/presets/default-esm",
  globals: {},
  moduleNameMapper: {
    "^three$": "<rootDir>/node_modules/three/build/three.module.js",
    "^(\\.{1,2}/.*)\\.js$": "$1", // Resolve .js extensions to .ts files
  },
  transform: {
    // ThreeJS ships only as ES modules, which Jest can't load unconverted.
    "node_modules/three/.+\\.js$": "<rootDir>/scripts/jest-esm.cjs",
    "^.+\\.(ts|tsx)$": [
      "ts-jest",
      {
        useESM: true,
      },
    ],
  },
  transformIgnorePatterns: ["/node_modules/(?!three/)"],
  extensionsToTreatAsEsm: [".ts", ".tsx"],
  testEnvironment: "node",
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"],
  testMatch: [
    "<rootDir>/src/__tests__/**/*.test.ts",
    "<rootDir>/demos/three-loop-roguelite/*.test.ts",
    "<rootDir>/demos/ghost-lure/*.test.ts",
    "<rootDir>/demos/kitchen-sink/*.test.ts",
    "<rootDir>/demos/star-tug/*.test.ts",
    "<rootDir>/demos/courier/*.test.ts",
    "<rootDir>/demos/tinderbox/*.test.ts",
    "<rootDir>/demos/ring-out/*.test.ts",
    "<rootDir>/demos/map-sketch/*.test.ts",
    "<rootDir>/demos/cinder-keep/*.test.ts",
    "<rootDir>/demos/ducks-in-a-row/*.test.ts",
    "<rootDir>/demos/huddle/*.test.ts",
    "<rootDir>/demos/pocket-comet/*.test.ts",
    "<rootDir>/demos/fathom/*.test.ts",
    "<rootDir>/demos/ember-road/*.test.ts",
    "<rootDir>/demos/pond/*.test.ts",
    "<rootDir>/demos/sheepdog/*.test.ts",
    "<rootDir>/demos/paint-tag/*.test.ts",
    "<rootDir>/demos/corner-coach/*.test.ts",
    "<rootDir>/demos/hen-weather/*.test.ts",
    "<rootDir>/demos/ember-rain/*.test.ts",
    "<rootDir>/demos/undertow/*.test.ts",
    "<rootDir>/demos/featherdown/*.test.ts",
  ],
};
