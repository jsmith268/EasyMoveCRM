/**
 * Test Helper Functions
 * 
 * This file contains utility functions that make writing tests easier.
 * These helpers handle common testing tasks like:
 * - Setting up mocks
 * - Waiting for async operations
 * - Cleaning up after tests
 * - Creating test data
 * 
 * Why use helpers?
 * - Reduces code duplication
 * - Makes tests more readable
 * - Ensures consistent test setup
 * - Easier to maintain
 */

import { jest } from '@jest/globals';

/**
 * Wait for a specified amount of time
 * 
 * Useful for testing timeouts, delays, or waiting for async operations.
 * 
 * @param ms - Milliseconds to wait
 * @returns Promise that resolves after the wait time
 * 
 * Example usage:
 * await wait(1000); // Wait 1 second
 */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Create a mock function that returns a value
 * 
 * Jest mocks are functions that we can control in tests.
 * This helper makes it easy to create a mock that returns a specific value.
 * 
 * @param returnValue - The value the mock should return
 * @returns A Jest mock function
 * 
 * Example usage:
 * const mockFn = createMockFunction('test value');
 * expect(mockFn()).toBe('test value');
 */
export function createMockFunction<T>(returnValue: T): jest.Mock<T> {
  return jest.fn(() => returnValue) as jest.Mock<T>;
}

/**
 * Create a mock function that returns a promise
 * 
 * Many of our functions are async (return promises).
 * This helper creates a mock async function.
 * 
 * @param returnValue - The value the promise should resolve to
 * @returns A Jest mock function that returns a promise
 * 
 * Example usage:
 * const mockAsyncFn = createMockAsyncFunction({ id: '123' });
 * const result = await mockAsyncFn();
 * expect(result.id).toBe('123');
 */
export function createMockAsyncFunction<T>(returnValue: T): jest.Mock<Promise<T>> {
  return jest.fn(() => Promise.resolve(returnValue)) as jest.Mock<Promise<T>>;
}

/**
 * Create a mock function that throws an error
 * 
 * Useful for testing error handling.
 * 
 * @param error - The error to throw
 * @returns A Jest mock function that throws the error
 * 
 * Example usage:
 * const mockErrorFn = createMockErrorFunction(new Error('Test error'));
 * await expect(mockErrorFn()).rejects.toThrow('Test error');
 */
export function createMockErrorFunction(error: Error): jest.Mock {
  return jest.fn(() => {
    throw error;
  });
}

/**
 * Create a mock function that returns a promise that rejects
 * 
 * Useful for testing async error handling.
 * 
 * @param error - The error the promise should reject with
 * @returns A Jest mock function that returns a rejecting promise
 */
export function createMockAsyncErrorFunction(error: Error): jest.Mock<Promise<never>> {
  return jest.fn(() => Promise.reject(error)) as jest.Mock<Promise<never>>;
}

/**
 * Reset all mocks
 * 
 * Call this in beforeEach to ensure tests don't affect each other.
 * 
 * Example usage:
 * beforeEach(() => {
 *   resetAllMocks();
 * });
 */
export function resetAllMocks(): void {
  jest.clearAllMocks();
}

/**
 * Mock console methods to avoid cluttering test output
 * 
 * Sometimes our code logs to console, which can clutter test output.
 * This mocks console methods so they don't print during tests.
 * 
 * Example usage:
 * beforeEach(() => {
 *   mockConsole();
 * });
 */
export function mockConsole(): void {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'info').mockImplementation(() => {});
}

/**
 * Restore console methods
 * 
 * Call this in afterEach to restore console after mocking.
 * 
 * Example usage:
 * afterEach(() => {
 *   restoreConsole();
 * });
 */
export function restoreConsole(): void {
  jest.restoreAllMocks();
}

/**
 * Create a date that's N minutes ago
 * 
 * Useful for testing time-based logic (e.g., "contacts created in last 5 minutes").
 * 
 * @param minutesAgo - How many minutes ago
 * @returns A Date object
 * 
 * Example usage:
 * const fiveMinutesAgo = dateMinutesAgo(5);
 * // Use this to test "recent contacts" logic
 */
export function dateMinutesAgo(minutesAgo: number): Date {
  const now = new Date();
  return new Date(now.getTime() - minutesAgo * 60 * 1000);
}

/**
 * Create a date that's N minutes in the future
 * 
 * @param minutesFuture - How many minutes in the future
 * @returns A Date object
 */
export function dateMinutesFuture(minutesFuture: number): Date {
  const now = new Date();
  return new Date(now.getTime() + minutesFuture * 60 * 1000);
}

/**
 * Check if two dates are approximately equal (within tolerance)
 * 
 * Sometimes dates might differ by milliseconds due to timing.
 * This checks if they're close enough (within tolerance).
 * 
 * @param date1 - First date
 * @param date2 - Second date
 * @param toleranceMs - Tolerance in milliseconds (default: 1000ms = 1 second)
 * @returns true if dates are within tolerance
 */
export function datesAreClose(
  date1: Date,
  date2: Date,
  toleranceMs: number = 1000
): boolean {
  const diff = Math.abs(date1.getTime() - date2.getTime());
  return diff <= toleranceMs;
}

/**
 * Create a test timeout that's longer than default
 * 
 * Some tests might take longer (e.g., waiting for network requests).
 * Use this to set a longer timeout for specific tests.
 * 
 * @param timeoutMs - Timeout in milliseconds
 * @returns A function that sets the timeout
 * 
 * Example usage:
 * test('slow test', async () => {
 *   setTestTimeout(10000); // 10 seconds
 *   // ... test code ...
 * });
 */
export function setTestTimeout(timeoutMs: number): void {
  jest.setTimeout(timeoutMs);
}
