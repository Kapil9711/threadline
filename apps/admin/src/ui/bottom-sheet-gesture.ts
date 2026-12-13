export function shouldDismissSheet(distance: number, velocity: number, sheetHeight: number) {
  const releaseDistance = Math.min(Math.max(sheetHeight * 0.22, 64), 120);
  return distance >= releaseDistance || (distance >= 24 && velocity >= 0.65);
}
