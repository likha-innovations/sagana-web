/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@sagana/ui/assets/.*$': '<rootDir>/src/tests/asset-mock.cjs',
    '^@sagana/shared$': '<rootDir>/../../packages/shared/src/index.ts',
    '^@sagana/shared/api/audit-log$': '<rootDir>/../../packages/shared/src/api/audit-log.api.ts',
    '^@sagana/shared/api/user$': '<rootDir>/../../packages/shared/src/api/user.api.ts',
    '^@sagana/shared/context/auth$': '<rootDir>/../../packages/shared/src/context/auth-context.tsx',
    '^@sagana/shared/context/socket$': '<rootDir>/../../packages/shared/src/context/socket-context.tsx',
    '^@sagana/shared/(.*)$': '<rootDir>/../../packages/shared/src/$1',
    '^@sagana/ui$': '<rootDir>/../../packages/ui/src/index.ts',
    '^@sagana/ui/(.*)$': '<rootDir>/../../packages/ui/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testMatch: ['<rootDir>/src/tests/**/*.test.ts', '<rootDir>/src/tests/**/*.test.tsx'],
  transform: {
    '^.+\\.tsx?$': [
      '<rootDir>/jest.transform.cjs',
      {
        diagnostics: false,
        tsconfig: {
          jsx: 'react-jsx',
          esModuleInterop: true,
          target: 'es2022',
          module: 'commonjs',
          types: ['jest', 'node'],
          paths: {
            '@/*': ['./src/*'],
          },
        },
      },
    ],
  },
}
