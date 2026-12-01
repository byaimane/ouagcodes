import SitePage, { generateMetadata, generateStaticParams } from '../../site/[domain]/page';

// Alias: core requirement words rewrites as /portfolio/[domain]; renderer is shared.
export { generateMetadata, generateStaticParams };

// ISR config must be declared locally (Next doesn't allow re-exported route config).
export const revalidate = 3600;
export const dynamicParams = true;

export default SitePage;
