export const canServeTables = (employee) =>
  /\b(server|waiter)\b/i.test(employee?.position ?? '');
