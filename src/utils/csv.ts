/** Uma célula de CSV. A aspa simples no início impede que o Excel execute um nome digitado como fórmula. */
export const csvCell = (value: unknown) => `"${String(value ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
