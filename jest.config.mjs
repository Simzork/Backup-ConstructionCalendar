import nextJest from 'next/jest.js'

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: './',
})

// Add any custom config to be passed to Jest
const customJestConfig = {
  coverageProvider: 'v8',
  testEnvironment: 'jest-environment-jsdom',
  // Add more setup options before each test is run
  setupFilesAfterEnv: ['<rootDir>/jest.setup.mjs'],
  moduleNameMapper: {
    // Handle module aliases
    '^@/components/(.*)$': '<rootDir>/src/components/$1',
    '^@/lib/(.*)$': '<rootDir>/src/lib/$1',
    '^@/hooks/(.*)$': '<rootDir>/src/hooks/$1',
  },
}

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
// I am disabling the eslint rule here because this is the recommended way to do this from the next/jest documentation.
// eslint-disable-next-line
export default async () => ({
    ...(await createJestConfig(customJestConfig)()),
    transformIgnorePatterns: [
        '/node_modules/(?!(lucide-react)/)',
        '^.+\\.module\\.(css|sass|scss)$',
    ],
});
