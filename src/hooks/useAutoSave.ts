"use client";

import { useEffect, useRef, useState } from "react";

interface UseAutoSaveOptions {
  delay?: number;
  onSave: (data: any) => Promise<void> | void;
  onError?: (error: any) => void;
  enabled?: boolean;
}

export function useAutoSave<T>(
  data: T,
  options: UseAutoSaveOptions
) {
  const { delay = 2000, onSave, onError, enabled = true } = options;
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const previousDataRef = useRef<T>(data);

  useEffect(() => {
    if (!enabled) return;

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Check if data has actually changed
    if (JSON.stringify(data) === JSON.stringify(previousDataRef.current)) {
      return;
    }

    // Set new timeout
    timeoutRef.current = setTimeout(async () => {
      try {
        setIsSaving(true);
        await onSave(data);
        setLastSaved(new Date());
        previousDataRef.current = data;
      } catch (error) {
        console.error("Auto-save failed:", error);
        onError?.(error);
      } finally {
        setIsSaving(false);
      }
    }, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [data, delay, onSave, onError, enabled]);

  return {
    isSaving,
    lastSaved,
    forceSave: async () => {
      try {
        setIsSaving(true);
        await onSave(data);
        setLastSaved(new Date());
        previousDataRef.current = data;
      } catch (error) {
        console.error("Force save failed:", error);
        onError?.(error);
      } finally {
        setIsSaving(false);
      }
    }
  };
}

// Hook para validação de formulários
export function useFormValidation<T extends Record<string, any>>(
  initialData: T,
  validationRules: Partial<Record<keyof T, (value: any) => string | null>>
) {
  const [data, setData] = useState<T>(initialData);
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<keyof T, boolean>>>({});

  const validate = (field?: keyof T) => {
    const newErrors: Partial<Record<keyof T, string>> = {};
    
    const fieldsToValidate = field ? [field] : Object.keys(validationRules) as (keyof T)[];
    
    fieldsToValidate.forEach(fieldName => {
      const rule = validationRules[fieldName];
      if (rule) {
        const error = rule(data[fieldName]);
        if (error) {
          newErrors[fieldName] = error;
        }
      }
    });

    setErrors(prev => ({ ...prev, ...newErrors }));
    return Object.keys(newErrors).length === 0;
  };

  const setValue = (field: keyof T, value: any) => {
    setData(prev => ({ ...prev, [field]: value }));
    setTouched(prev => ({ ...prev, [field]: true }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const setTouchedField = (field: keyof T) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    validate(field);
  };

  const isValid = Object.keys(errors).length === 0;
  const hasErrors = Object.values(errors).some(error => error !== undefined);

  return {
    data,
    errors,
    touched,
    isValid,
    hasErrors,
    setValue,
    setTouchedField,
    validate,
    reset: () => {
      setData(initialData);
      setErrors({});
      setTouched({});
    }
  };
}
