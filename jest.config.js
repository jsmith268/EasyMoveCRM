/**
 * Jest Configuration
 * 
 * This file configures Jest, our testing framework.
 * Jest will run all files ending in .test.ts in the src/tests directory.
 * 
 * Key settings:
 * - preset: 'ts-jest' - Allows Jest to understand TypeScript
 * - testEnvironment: 'node' - Runs tests in Node.js (not a browser)
 * - collectCoverage: false - Coverage reports are optional (use npm test:coverage to enable)
 * - coverageDirectory: 'coverage' - Where coverage reports are saved
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.test.ts',
    '!src/**/*.spec.ts',
    '!src/tests/**',
  ],
  coverageDirectory: 'coverage',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
};
