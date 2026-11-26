import { useState, useEffect } from 'react';

/**
 * Custom hook to sync state with window.localStorage.
 * 
 * Demonstrates:
 * - Lazy initialization of useState to avoid reading storage on every render.
 * - useEffect to synchronize state changes to localStorage.
 * - Error handling for JSON parsing or storage quota issues.
 * 
 * @param {string} key - LocalStorage key
 * @param {any} initialValue - Fallback value if no stored value exists
 */
export function useLocalStorage(key, initialValue) {
  // Read existing value or fallback to initialValue
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  });

  // Sync to localStorage whenever storedValue or key changes
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(storedValue));
    } catch (error) {
      console.warn(`Error writing to localStorage key "${key}":`, error);
    }
  }, [key, storedValue]);

  return [storedValue, setStoredValue];
}

export default useLocalStorage;
