export type LocationDef = {
  slug: string;
  city: string;
  region: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string;
  heroTitle: string;
  heroIntro: string;
  serviceKeywords: string[];
  painPoints: string[];
  industries: Array<{
    label: string;
    slug: string;
    description: string;
  }>;
};

export const locations: LocationDef[] = [
  {
    slug: 'newark',
    city: 'Newark',
    region: 'New Jersey',
    seoTitle: 'Newark NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Web design and local SEO for Newark, NJ small businesses. We build plumber, construction, salon, barbershop, restaurant, and service business websites that generate calls and leads.',
    keywords:
      'Newark NJ web design, Newark local SEO, Newark plumber website design, Newark construction company website, Newark salon website design, Newark barbershop website design, Newark restaurant website design, small business website developer Newark',
    heroTitle: 'Newark, NJ web design for local businesses that need more calls',
    heroIntro:
      'Vincent Web Agency builds conversion-focused websites and local SEO landing pages for Newark businesses that want to rank better, look more credible, and generate more leads from Google.',
    serviceKeywords: ['plumber', 'construction', 'salon', 'barbershop', 'restaurant', 'landscaping', 'cleaning service'],
    painPoints: [
      'Low visibility in local search results',
      'Outdated websites that do not convert visitors into leads',
      'Weak location signals for Google Maps and service-area SEO',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Emergency plumbing, drain cleaning, water heater, and service-area pages designed to convert Newark searches into calls.' },
      { label: 'Construction', slug: 'construction', description: 'Contractor websites with project galleries, estimates, and trust-focused messaging for Newark homeowners and property managers.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Booking-ready salon and barbershop websites that turn Instagram and Google traffic into appointments.' },
      { label: 'Restaurants', slug: 'restaurants', description: 'Restaurant sites with menus, ordering links, and mobile-first layouts for diners searching in Newark.' },
    ],
  },
  {
    slug: 'jersey-city',
    city: 'Jersey City',
    region: 'New Jersey',
    seoTitle: 'Jersey City NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Web design and local SEO for Jersey City, NJ. We build websites for plumbers, contractors, salons, barbershops, restaurants, and service businesses that need stronger Google visibility.',
    keywords:
      'Jersey City web design, Jersey City local SEO, Jersey City plumber website, Jersey City contractor web design, Jersey City salon website design, Jersey City barbershop website, Jersey City restaurant website, small business website developer Jersey City',
    heroTitle: 'Jersey City web design and SEO built for competitive local search',
    heroIntro:
      'From service businesses to beauty brands, we help Jersey City companies compete with stronger local landing pages, better calls to action, and faster mobile experiences.',
    serviceKeywords: ['plumber', 'contractor', 'salon', 'barbershop', 'nail salon', 'restaurant', 'auto repair'],
    painPoints: [
      'Crowded search results and expensive paid ads',
      'Poor mobile experience for users searching on the go',
      'Missing pages targeting core city and service keywords',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Plumbing websites with quote forms, emergency CTAs, and location relevance for Jersey City neighborhoods.' },
      { label: 'Construction', slug: 'construction', description: 'Construction company websites that support trust, project showcases, and inbound estimate requests.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Beauty and barber sites with brand-forward design, booking, and stronger local SEO structure.' },
      { label: 'Restaurants', slug: 'restaurants', description: 'Restaurant pages with reservations, menus, and local search intent optimization for Jersey City customers.' },
    ],
  },
  {
    slug: 'paterson',
    city: 'Paterson',
    region: 'New Jersey',
    seoTitle: 'Paterson NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Paterson, NJ web design and local SEO for plumbers, construction companies, salons, barbershops, restaurants, cleaners, and more. Get a website that helps you rank and convert.',
    keywords:
      'Paterson NJ web design, Paterson local SEO, Paterson plumber website design, Paterson construction website, Paterson salon website, Paterson barbershop website, Paterson cleaning company website, Paterson restaurant website',
    heroTitle: 'Paterson local business websites designed to rank and convert',
    heroIntro:
      'We help Paterson businesses strengthen their online presence with service-focused websites, local keyword coverage, and pages built to generate more calls from Google.',
    serviceKeywords: ['plumber', 'construction', 'salon', 'barbershop', 'cleaning company', 'restaurant', 'landscaping'],
    painPoints: [
      'Generic websites with no city-level SEO targeting',
      'Too few trust signals for homeowners comparing local providers',
      'Lead forms and booking flows that are hard to use on mobile',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Paterson plumbing sites with service area copy, urgent-call prompts, and quote requests.' },
      { label: 'Construction', slug: 'construction', description: 'Contractor pages that highlight work quality, estimates, and project proof for Paterson clients.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Salon and barber websites that support local discovery, booking, and style-driven branding.' },
      { label: 'Cleaners', slug: 'cleaners', description: 'Cleaning company websites for recurring plans, residential service areas, and trust-building content.' },
    ],
  },
  {
    slug: 'edison',
    city: 'Edison',
    region: 'New Jersey',
    seoTitle: 'Edison NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Edison, NJ web design and local SEO for service businesses. We build websites for plumbers, contractors, salons, barbershops, nail salons, restaurants, and local companies that want more leads.',
    keywords:
      'Edison NJ web design, Edison local SEO, Edison plumber website design, Edison contractor website, Edison salon website design, Edison barbershop website, Edison nail salon website, Edison restaurant website',
    heroTitle: 'Edison, NJ website design for service businesses and local brands',
    heroIntro:
      'Vincent Web Agency helps Edison businesses win more local searches with modern web design, location-relevant copy, and SEO structures built around how people actually search.',
    serviceKeywords: ['plumber', 'construction', 'salon', 'barbershop', 'nail salon', 'restaurant', 'landing page'],
    painPoints: [
      'Sites that look fine but do not generate enough inbound leads',
      'Weak keyword coverage for city plus service combinations',
      'No focused landing pages for high-value services and locations',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Edison plumber websites with lead forms, service pages, and mobile-first conversion design.' },
      { label: 'Construction', slug: 'construction', description: 'Construction and contractor websites built for estimates, project showcases, and local trust.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Salon, barber, and beauty websites that support booking, galleries, and local keyword relevance.' },
      { label: 'Nail Salons', slug: 'nail-salons', description: 'Nail salon websites for appointments, service menus, and stronger visibility in Edison searches.' },
    ],
  },
  {
    slug: 'elizabeth',
    city: 'Elizabeth',
    region: 'New Jersey',
    seoTitle: 'Elizabeth NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Elizabeth, NJ web design and local SEO for plumbers, construction companies, salons, barbershops, restaurants, and service businesses that want more calls and leads from Google.',
    keywords:
      'Elizabeth NJ web design, Elizabeth local SEO, Elizabeth plumber website design, Elizabeth construction website, Elizabeth salon website, Elizabeth barbershop website, Elizabeth restaurant website, small business website developer Elizabeth',
    heroTitle: 'Elizabeth, NJ web design built to help local businesses rank higher',
    heroIntro:
      'Vincent Web Agency creates local SEO landing pages and modern business websites for Elizabeth companies that need stronger visibility, better conversion rates, and more inbound leads.',
    serviceKeywords: ['plumber', 'construction', 'salon', 'barbershop', 'restaurant', 'auto repair', 'cleaning service'],
    painPoints: [
      'City and service keywords are not mapped to dedicated pages',
      'Outdated sites that fail to build trust quickly',
      'Missed calls and leads from weak mobile conversion paths',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Elizabeth plumber websites with emergency calls to action, quote forms, and SEO-ready service pages.' },
      { label: 'Construction', slug: 'construction', description: 'Contractor websites for Elizabeth companies that need project galleries and stronger estimate funnels.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Barber and salon sites that turn branded and local discovery traffic into appointments.' },
      { label: 'Restaurants', slug: 'restaurants', description: 'Restaurant websites with reservations, menus, and local search intent alignment for Elizabeth diners.' },
    ],
  },
  {
    slug: 'woodbridge',
    city: 'Woodbridge',
    region: 'New Jersey',
    seoTitle: 'Woodbridge NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Woodbridge, NJ web design and SEO for local businesses including plumbers, contractors, salons, barbershops, restaurants, and service companies that want more qualified leads.',
    keywords:
      'Woodbridge NJ web design, Woodbridge local SEO, Woodbridge plumber website design, Woodbridge contractor website, Woodbridge salon website, Woodbridge barbershop website, Woodbridge restaurant website, small business website developer Woodbridge',
    heroTitle: 'Woodbridge websites and local SEO for high-intent service searches',
    heroIntro:
      'We help Woodbridge businesses build more search visibility with focused location pages, better website messaging, and lead-generation design tailored to local demand.',
    serviceKeywords: ['plumber', 'construction', 'salon', 'barbershop', 'restaurant', 'landscaping', 'nail salon'],
    painPoints: [
      'Weak city-level SEO footprint for core services',
      'Homepages trying to rank for too many services at once',
      'Not enough internal links supporting local landing pages',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Woodbridge plumber sites with service-area coverage, trust blocks, and click-to-call design.' },
      { label: 'Construction', slug: 'construction', description: 'Construction company websites for Woodbridge contractors who need more estimate requests.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Salon and barber websites that support bookings, stylist visibility, and neighborhood search relevance.' },
      { label: 'Nail Salons', slug: 'nail-salons', description: 'Woodbridge nail salon websites with service menus, booking, and city-focused beauty keywords.' },
    ],
  },
  {
    slug: 'hoboken',
    city: 'Hoboken',
    region: 'New Jersey',
    seoTitle: 'Hoboken NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Hoboken, NJ web design and local SEO for salons, barbershops, restaurants, plumbers, contractors, and growing small businesses that want better Google visibility.',
    keywords:
      'Hoboken NJ web design, Hoboken local SEO, Hoboken salon website design, Hoboken barbershop website, Hoboken restaurant website, Hoboken plumber website design, Hoboken contractor website, small business website developer Hoboken',
    heroTitle: 'Hoboken local business websites that turn search traffic into leads',
    heroIntro:
      'From beauty and hospitality brands to home service companies, we build Hoboken websites that look premium, load fast, and target the location terms people search every day.',
    serviceKeywords: ['salon', 'barbershop', 'restaurant', 'plumber', 'construction', 'nail salon', 'landing page'],
    painPoints: [
      'Strong competition for local search visibility',
      'Brand-led businesses with weak booking or inquiry funnels',
      'City pages missing from the site architecture',
    ],
    industries: [
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Hoboken beauty and barber websites with booking integration and stronger local discovery signals.' },
      { label: 'Restaurants', slug: 'restaurants', description: 'Restaurant websites for Hoboken with menus, reservations, and mobile-first customer journeys.' },
      { label: 'Plumbers', slug: 'plumbers', description: 'Plumber landing pages for Hoboken searchers needing urgent service and fast contact options.' },
      { label: 'Construction', slug: 'construction', description: 'Contractor websites that position Hoboken firms as credible, modern, and easy to contact.' },
    ],
  },
  {
    slug: 'clifton',
    city: 'Clifton',
    region: 'New Jersey',
    seoTitle: 'Clifton NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Clifton, NJ web design and local SEO for plumbers, construction companies, salons, barbershops, restaurants, cleaners, and service businesses that want more leads.',
    keywords:
      'Clifton NJ web design, Clifton local SEO, Clifton plumber website design, Clifton construction website, Clifton salon website, Clifton barbershop website, Clifton cleaning company website, Clifton restaurant website',
    heroTitle: 'Clifton, NJ web design focused on lead generation and local SEO',
    heroIntro:
      'We build Clifton business websites that target city-plus-service searches, improve trust with local customers, and create a clearer path from Google visit to phone call or form submission.',
    serviceKeywords: ['plumber', 'construction', 'salon', 'barbershop', 'restaurant', 'cleaning company', 'landscaping'],
    painPoints: [
      'Limited search visibility for high-value local services',
      'Low trust from generic, outdated website design',
      'City search intent not reflected in page copy and structure',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Clifton plumber websites that support SEO, emergency contact, and quote-request conversion.' },
      { label: 'Construction', slug: 'construction', description: 'Construction websites with proof-driven messaging and estimate funnels for Clifton contractors.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Salon and barber sites built for appointments, image-driven trust, and local keyword rankings.' },
      { label: 'Cleaners', slug: 'cleaners', description: 'Clifton cleaning company pages for recurring service leads, trust signals, and service-area SEO.' },
    ],
  },
  {
    slug: 'trenton',
    city: 'Trenton',
    region: 'New Jersey',
    seoTitle: 'Trenton NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Trenton, NJ web design and local SEO for plumbers, contractors, salons, barbershops, restaurants, and local service businesses that need stronger rankings and more leads.',
    keywords:
      'Trenton NJ web design, Trenton local SEO, Trenton plumber website design, Trenton contractor website, Trenton salon website, Trenton barbershop website, Trenton restaurant website, small business website developer Trenton',
    heroTitle: 'Trenton websites and SEO for local businesses that need growth',
    heroIntro:
      'Vincent Web Agency helps Trenton businesses compete with cleaner websites, stronger local pages, and city-focused keyword targeting that supports organic lead generation.',
    serviceKeywords: ['plumber', 'construction', 'salon', 'barbershop', 'restaurant', 'auto repair', 'cleaning service'],
    painPoints: [
      'Poor organic visibility for city and service combinations',
      'Websites that do not clearly show expertise or service scope',
      'Not enough local landing pages to support Google relevance',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Trenton plumber websites focused on service pages, emergency contact, and estimate requests.' },
      { label: 'Construction', slug: 'construction', description: 'Contractor websites built to help Trenton companies win more residential and commercial inquiries.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Trenton salon and barber websites with booking, galleries, and local keyword support.' },
      { label: 'Restaurants', slug: 'restaurants', description: 'Restaurant sites for Trenton businesses that need better mobile experiences and local intent coverage.' },
    ],
  },
  {
    slug: 'irvington',
    city: 'Irvington',
    region: 'New Jersey',
    seoTitle: 'Irvington NJ Web Design & Local SEO for Small Businesses',
    seoDescription:
      'Irvington, NJ web design and local SEO for plumbers, construction companies, salons, barbershops, restaurants, and service businesses that want more calls from Google.',
    keywords:
      'Irvington NJ web design, Irvington local SEO, Irvington plumber website design, Irvington construction website, Irvington salon website, Irvington barbershop website, Irvington restaurant website, small business website developer Irvington',
    heroTitle: 'Irvington local business websites designed for calls, leads, and rankings',
    heroIntro:
      'We help Irvington businesses strengthen their presence online with targeted local landing pages, better conversion design, and keyword coverage built around how nearby customers search.',
    serviceKeywords: ['plumber', 'construction', 'salon', 'barbershop', 'restaurant', 'landscaping', 'cleaning service'],
    painPoints: [
      'Local service keywords are not supported by dedicated pages',
      'Older websites that do not feel trustworthy on mobile',
      'Too few internal links and location signals for SEO growth',
    ],
    industries: [
      { label: 'Plumbers', slug: 'plumbers', description: 'Irvington plumber sites built for emergency calls, service-area relevance, and stronger conversion.' },
      { label: 'Construction', slug: 'construction', description: 'Construction company websites for Irvington businesses that need project proof and quote requests.' },
      { label: 'Salon & Barbershop', slug: 'barbers', description: 'Salon and barber sites that support bookings, image-led branding, and neighborhood discovery.' },
      { label: 'Restaurants', slug: 'restaurants', description: 'Restaurant websites that help Irvington businesses present menus, orders, and trust clearly.' },
    ],
  },
];

const locationSlugSet = new Set(locations.map((location) => location.slug));

export function getLocationBySlug(slug: string): LocationDef | undefined {
  return locations.find((location) => location.slug === slug);
}

export function isLocationSlug(slug: string): boolean {
  return locationSlugSet.has(slug);
}