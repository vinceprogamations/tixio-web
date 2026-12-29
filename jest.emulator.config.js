module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/*.emulator.test.ts'],
  transform: { '^.+\\.ts$': ['next/dist/build/swc/jest-transformer', {}] },
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  maxWorkers: 1,
  testTimeout: 30000, // transações simultâneas esperam umas pelas outras
}
