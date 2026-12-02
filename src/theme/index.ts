/** Colours and sizes shared by every screen. Big targets and big text, for small fingers. */
export const colors = {
  brand: '#FF7043',
  brandDark: '#E64A19',
  accent: '#26A69A',
  background: '#FFF8E1',
  card: '#FFFFFF',
  ink: '#3E2723',
  muted: '#6D4C41',
  good: '#2E7D32',
  bad: '#C62828',
  star: '#FFB300',
};

export const space = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32 };

export const radius = { card: 24, button: 22 };

export const topicPalette: [string, string][] = [
  ['#FF8A65', '#FFB74D'],
  ['#42A5F5', '#1E88E5'],
  ['#66BB6A', '#43A047'],
  ['#AB47BC', '#8E24AA'],
  ['#EF5350', '#E53935'],
  ['#26C6DA', '#00ACC1'],
  ['#FFCA28', '#FFA000'],
  ['#EC407A', '#D81B60'],
];

export function paletteFor(index: number): [string, string] {
  return topicPalette[((index % topicPalette.length) + topicPalette.length) % topicPalette.length];
}
