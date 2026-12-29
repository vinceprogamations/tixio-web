/**
 * Utilitários para validação de idade e classificação indicativa
 */

import { parseEventDate } from "@/utils/dateUtils";
import { AgeRating } from "@/components/AgeRatingBadge";

export interface AgeValidationResult {
  allowed: boolean;
  userAge: number;
  requiredAge: number;
  reason?: string;
}

/**
 * Calcula a idade do usuário baseado na data de nascimento
 */
export function calculateAge(birthDate: Date | string): number {
  const birth = typeof birthDate === 'string' ? (parseEventDate(birthDate) ?? new Date(birthDate)) : birthDate;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  
  return age;
}

/**
 * Valida se o usuário pode acessar um evento baseado na classificação indicativa
 */
export function validateAgeAccess(
  userBirthDate: Date | string | null | undefined,
  eventRating: AgeRating
): AgeValidationResult {
  const requiredAges: Record<AgeRating, number> = {
    "L": 0,
    "10": 10,
    "12": 12,
    "14": 14,
    "16": 16,
    "18": 18,
  };

  const requiredAge = requiredAges[eventRating];

  // Se não tem data de nascimento, permitir acesso mas avisar
  if (!userBirthDate) {
    return {
      allowed: true, // Permitir mas pode mostrar aviso
      userAge: 0,
      requiredAge,
      reason: "Data de nascimento não informada"
    };
  }

  const userAge = calculateAge(userBirthDate);
  const allowed = userAge >= requiredAge;

  return {
    allowed,
    userAge,
    requiredAge,
    reason: allowed ? undefined : `Idade mínima: ${requiredAge} anos`
  };
}

/**
 * Obtém a descrição da classificação indicativa
 */
export function getRatingDescription(rating: AgeRating): string {
  const descriptions: Record<AgeRating, string> = {
    "L": "Livre para todos os públicos",
    "10": "Não recomendado para menores de 10 anos",
    "12": "Não recomendado para menores de 12 anos",
    "14": "Não recomendado para menores de 14 anos",
    "16": "Não recomendado para menores de 16 anos",
    "18": "Não recomendado para menores de 18 anos",
  };

  return descriptions[rating];
}

