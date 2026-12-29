import {
  sanitizeString,
  validateCPF,
  validateEmail,
  validateFirestoreId,
  validatePositiveNumber,
  validateSchema,
} from '@/utils/validation';

describe('validação de entradas', () => {
  it('normaliza e valida e-mails', () => {
    expect(validateEmail('  Pessoa@Example.com ')).toMatchObject({ valid: true, sanitized: 'pessoa@example.com' });
    expect(validateEmail('pessoa@').valid).toBe(false);
    expect(validateEmail('').valid).toBe(false);
  });

  it('confere os dígitos verificadores do CPF', () => {
    expect(validateCPF('529.982.247-25')).toMatchObject({ valid: true, sanitized: '52998224725' });
    expect(validateCPF('529.982.247-26').valid).toBe(false);
    expect(validateCPF('111.111.111-11').valid).toBe(false);
  });

  it('respeita os limites numéricos', () => {
    expect(validatePositiveNumber('3', 1, 100)).toMatchObject({ valid: true, sanitized: 3 });
    expect(validatePositiveNumber(0, 1, 100).valid).toBe(false);
    expect(validatePositiveNumber(101, 1, 100).valid).toBe(false);
    expect(validatePositiveNumber('abc').valid).toBe(false);
  });

  it('recusa IDs com caminho do Firestore', () => {
    expect(validateFirestoreId('abc_123-X').valid).toBe(true);
    expect(validateFirestoreId('users/abc').valid).toBe(false);
  });

  it('remove marcação perigosa de textos', () => {
    expect(sanitizeString(' <b onclick=x>Show</b> ')).toBe('b xShow/b');
  });

  it('agrupa os erros do schema por campo', () => {
    const result = validateSchema({ id: 'a/b', qty: 2 }, {
      id: validateFirestoreId,
      qty: (value) => validatePositiveNumber(value, 1, 10),
    });
    expect(result.valid).toBe(false);
    expect(Object.keys(result.errors)).toEqual(['id']);
  });
});
