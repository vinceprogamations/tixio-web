/**
 * Validação e sanitização robusta de inputs
 */

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: any;
}

/**
 * Sanitiza string removendo caracteres perigosos
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove < e >
    .replace(/javascript:/gi, '') // Remove javascript:
    .replace(/on\w+=/gi, '') // Remove event handlers
    .slice(0, 1000); // Limite de tamanho
}

/**
 * Valida e sanitiza email
 */
export function validateEmail(email: string): ValidationResult {
  const errors: string[] = [];
  
  if (!email || typeof email !== 'string') {
    errors.push('Email é obrigatório');
    return { valid: false, errors };
  }

  const sanitized = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  
  if (!emailRegex.test(sanitized)) {
    errors.push('Email inválido');
  }

  if (sanitized.length > 254) {
    errors.push('Email muito longo');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: errors.length === 0 ? sanitized : undefined,
  };
}

/**
 * Valida e sanitiza CPF
 */
export function validateCPF(cpf: string): ValidationResult {
  const errors: string[] = [];
  
  if (!cpf || typeof cpf !== 'string') {
    errors.push('CPF é obrigatório');
    return { valid: false, errors };
  }

  // Remove caracteres não numéricos
  const cleaned = cpf.replace(/\D/g, '');
  
  if (cleaned.length !== 11) {
    errors.push('CPF deve ter 11 dígitos');
    return { valid: false, errors };
  }

  // Validação de dígitos verificadores
  if (/^(\d)\1{10}$/.test(cleaned)) {
    errors.push('CPF inválido (números repetidos)');
    return { valid: false, errors };
  }

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleaned.charAt(i)) * (10 - i);
  }
  let digit = 11 - (sum % 11);
  if (digit >= 10) digit = 0;
  if (digit !== parseInt(cleaned.charAt(9))) {
    errors.push('CPF inválido');
    return { valid: false, errors };
  }

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cleaned.charAt(i)) * (11 - i);
  }
  digit = 11 - (sum % 11);
  if (digit >= 10) digit = 0;
  if (digit !== parseInt(cleaned.charAt(10))) {
    errors.push('CPF inválido');
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: cleaned,
  };
}

/**
 * Valida número positivo
 */
export function validatePositiveNumber(
  value: any,
  min: number = 0,
  max: number = Number.MAX_SAFE_INTEGER
): ValidationResult {
  const errors: string[] = [];
  
  const num = Number(value);
  
  if (isNaN(num)) {
    errors.push('Valor deve ser um número');
    return { valid: false, errors };
  }

  if (num < min) {
    errors.push(`Valor deve ser maior ou igual a ${min}`);
  }

  if (num > max) {
    errors.push(`Valor deve ser menor ou igual a ${max}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: errors.length === 0 ? num : undefined,
  };
}

/**
 * Valida string com tamanho mínimo e máximo
 */
export function validateString(
  value: any,
  minLength: number = 1,
  maxLength: number = 1000
): ValidationResult {
  const errors: string[] = [];
  
  if (typeof value !== 'string') {
    errors.push('Valor deve ser uma string');
    return { valid: false, errors };
  }

  const sanitized = sanitizeString(value);
  
  if (sanitized.length < minLength) {
    errors.push(`Texto deve ter pelo menos ${minLength} caracteres`);
  }

  if (sanitized.length > maxLength) {
    errors.push(`Texto deve ter no máximo ${maxLength} caracteres`);
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: errors.length === 0 ? sanitized : undefined,
  };
}

/**
 * Valida ID do Firestore (alphanumeric + underscore)
 */
export function validateFirestoreId(id: string): ValidationResult {
  const errors: string[] = [];
  
  if (!id || typeof id !== 'string') {
    errors.push('ID é obrigatório');
    return { valid: false, errors };
  }

  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    errors.push('ID inválido');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: errors.length === 0 ? id : undefined,
  };
}

/**
 * Valida objeto com schema
 */
export function validateSchema<T>(
  data: any,
  schema: Record<string, (value: any) => ValidationResult>
): { valid: boolean; errors: Record<string, string[]>; sanitized?: T } {
  const errors: Record<string, string[]> = {};
  const sanitized: any = {};

  for (const [key, validator] of Object.entries(schema)) {
    const result = validator(data[key]);
    if (!result.valid) {
      errors[key] = result.errors;
    } else if (result.sanitized !== undefined) {
      sanitized[key] = result.sanitized;
    } else {
      sanitized[key] = data[key];
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: Object.keys(errors).length === 0 ? (sanitized as T) : undefined,
  };
}

