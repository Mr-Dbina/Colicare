module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/firebase'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  testTimeout: 30000,
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: {
          target: 'ES2022',
          module: 'CommonJS',
          moduleResolution: 'Node',
          esModuleInterop: true,
          strict: true,
          skipLibCheck: true,
          ignoreDeprecations: '6.0',
          baseUrl: __dirname,
          paths: { '@/*': ['./src/*'] },
        },
      },
    ],
  },
};
