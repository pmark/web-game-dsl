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
    "<rootDir>/demos/kitchen-sink/*.test.ts",
    "<rootDir>/demos/map-sketch/*.test.ts",
    "<rootDir>/demos/star-tug/*.test.ts",
    "<rootDir>/scripts/courier-benchmark/*.test.ts",
    "<rootDir>/demos/tinderbox/*.test.ts",
    "<rootDir>/demos/pond/*.test.ts",
    "<rootDir>/demos/sheepdog/*.test.ts",
    "<rootDir>/demos/sheepdog-3d/*.test.ts",
    "<rootDir>/demos/honey-hurry/*.test.ts",
  ],
};
