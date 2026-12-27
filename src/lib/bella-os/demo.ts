export function bellaDemoEnabled(): boolean {
  return process.env.NODE_ENV === 'development' && process.env.BELLA_OS_DEMO === '1';
}

export function bellaUserEnabled(userId: string): boolean {
  return bellaDemoEnabled() || (userId !== 'usr_demo_owner' && userId !== 'usr_demo_cashier');
}
