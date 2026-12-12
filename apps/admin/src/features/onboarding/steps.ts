export const welcomeSteps = [
  { title: 'welcome1Title', body: 'welcome1Body' },
  { title: 'welcome2Title', body: 'welcome2Body' },
  { title: 'welcome3Title', body: 'welcome3Body' },
] as const;

export function advanceWelcome(step: number) {
  return step >= welcomeSteps.length - 1 ? null : step + 1;
}
