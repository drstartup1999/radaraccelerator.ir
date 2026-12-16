/** Brand tokens editable by Admin (Brand & Appearance settings). Never hardcode these in UI code. */
export interface BrandTokens {
  primary: string;
  primaryText: string;
  link: string;
  accent: string;
  accentText: string;
  ink: string;
  background: string;
  fontFamily: string;
  logo: { horizontal: string | null; vertical: string | null; logotype: string | null; symbol: string | null };
  name: string;
  tagline: string;
}
