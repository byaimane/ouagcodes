'use client';

import type { PortfolioView, ThemeId } from '@/types/portfolio';
import { BentoGridTemplate } from './bento-grid';
import { TerminalHackerTemplate } from './terminal-hacker';
import { MinimalDarkTemplate } from './minimal-dark';
import { EditorialLightTemplate } from './editorial-light';

export function PortfolioTemplate({ view, themeId }: { view: PortfolioView; themeId?: ThemeId }) {
  const theme = themeId ?? view.portfolio.theme_id ?? 'bento-grid';
  switch (theme) {
    case 'terminal-hacker':
      return <TerminalHackerTemplate view={view} />;
    case 'minimal-dark':
      return <MinimalDarkTemplate view={view} />;
    case 'editorial-light':
      return <EditorialLightTemplate view={view} />;
    case 'bento-grid':
    default:
      return <BentoGridTemplate view={view} />;
  }
}
