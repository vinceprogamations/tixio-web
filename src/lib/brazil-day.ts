/** Dia (AAAA-MM-DD) no fuso de São Paulo, que é o do calendário dos eventos. */
export const brazilDay = (time: number = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(time);
