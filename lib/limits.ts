export function allowed(signed: boolean, used: number, total: number) {
  return used < (signed ? 320 : 160) && total < 1600;
}
