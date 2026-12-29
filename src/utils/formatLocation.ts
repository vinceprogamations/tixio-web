/**
 * Formata endereço para exibição simplificada (estilo Apple)
 * Extrai apenas o nome do local e a cidade
 * 
 * Exemplo:
 * "Kuka, Avenida Henry Ford, Parque da Mooca, Mooca, São Paulo, Região Imediata de..."
 * → "Kuka • São Paulo, SP"
 */
export function formatLocation(location: string): string {
  if (!location) return "Local não informado";
  
  // Remove espaços extras
  const cleanLocation = location.trim();
  
  // Se já for curto (menos de 50 caracteres), retorna como está
  if (cleanLocation.length <= 50) {
    return cleanLocation;
  }
  
  // Divide por vírgulas
  const parts = cleanLocation.split(',').map(p => p.trim()).filter(p => p);
  
  if (parts.length === 0) return cleanLocation;
  
  // Primeira parte geralmente é o nome do local
  const venueName = parts[0];
  
  // Procura por cidade (geralmente uma das últimas partes que contém "São Paulo", "Rio de Janeiro", etc)
  let city = '';
  let state = '';
  
  // Padrões comuns de cidades brasileiras
  const cityPatterns = [
    /São Paulo/i,
    /Rio de Janeiro/i,
    /Belo Horizonte/i,
    /Salvador/i,
    /Brasília/i,
    /Curitiba/i,
    /Recife/i,
    /Porto Alegre/i,
    /Fortaleza/i,
    /Campinas/i,
  ];
  
  // Procura cidade nas partes
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    
    // Verifica se é uma cidade conhecida
    for (const pattern of cityPatterns) {
      if (pattern.test(part)) {
        city = part;
        // Tenta pegar o estado se estiver na próxima parte ou na mesma
        if (i + 1 < parts.length) {
          const nextPart = parts[i + 1];
          if (/^(SP|RJ|MG|BA|DF|PR|PE|RS|CE|SC|GO|AM|PA|ES|PB|RN|MT|AL|PI|TO|MS|SE|RO|AC|AP|RR)$/i.test(nextPart)) {
            state = nextPart.toUpperCase();
          }
        }
        break;
      }
    }
    
    // Se encontrou cidade, para
    if (city) break;
  }
  
  // Se não encontrou cidade, tenta pegar a penúltima ou última parte
  if (!city && parts.length >= 2) {
    const lastPart = parts[parts.length - 1];
    const secondLastPart = parts[parts.length - 2];
    
    // Se a última parte parece ser um estado ou região, pega a penúltima
    if (/^(SP|RJ|MG|BA|DF|PR|PE|RS|CE|SC|GO|AM|PA|ES|PB|RN|MT|AL|PI|TO|MS|SE|RO|AC|AP|RR|Região)/i.test(lastPart)) {
      city = secondLastPart;
    } else {
      city = lastPart;
    }
  }
  
  // Formata resultado
  if (city) {
    const statePart = state ? `, ${state}` : '';
    return `${venueName} • ${city}${statePart}`;
  }
  
  // Fallback: retorna apenas o nome do local
  return venueName;
}

