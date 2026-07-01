import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { getSiteUrl, SITE_NAME } from './site';

type PageSeoProps = {
  title: string;
  description: string;
  keywords?: string;
  noIndex?: boolean;
};

export function PageSeo({ title, description, keywords, noIndex }: PageSeoProps) {
  const { pathname } = useLocation();
  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}${pathname === '/' ? '' : pathname}`;
  const ogImage = `${siteUrl}/assets/portfolio/featured.png`;
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;

  return (
    <Helmet prioritizeSeoTags>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {keywords ? <meta name="keywords" content={keywords} /> : null}
      <link rel="canonical" href={canonical} />
      {noIndex ? <meta name="robots" content="noindex,nofollow" /> : <meta name="robots" content="index,follow" />}
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:alt" content="Vincent Web Agency portfolio preview" />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:locale" content="en_US" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />
      <meta name="twitter:site" content="@vincentwebagency" />
    </Helmet>
  );
}
