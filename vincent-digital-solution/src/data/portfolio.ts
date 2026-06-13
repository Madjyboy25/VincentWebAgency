export interface PortfolioProject {
  name: string;
  industry: string;
  description: string;
  image: string;
  website: string;
}

export const portfolioCategories = [
  'All',
  'Plumbing',
  'Barber Shop',
  'Landscaping',
  'Restaurant',
  'Cleaning Service',
  'Auto Repair',
  'Roofing',
  'Other',
];

export const portfolioProjects: PortfolioProject[] = [
  {
    name: 'Vincent Plumbing',
    industry: 'Plumbing',
    description: 'Modern plumbing website designed to generate service calls and estimate requests.',
    image: '/assets/portfolio/plumbing.png',
    website: 'https://vincent-plumbing.vercel.app',
  },
  {
    name: 'Vincent Barber Shop',
    industry: 'Barber Shop',
    description: 'Premium barber website featuring modern branding and online appointment booking.',
    image: '{BARBER_IMAGE}',
    website: '{BARBER_URL}',
  },
  {
    name: 'Vincent Landscaping',
    industry: 'Landscaping',
    description: 'Professional landscaping website focused on quote requests and showcasing completed projects.',
    image: '{LANDSCAPING_IMAGE}',
    website: '{LANDSCAPING_URL}',
  },
];

export const featuredProject: PortfolioProject = {
  name: '{FEATURED_PROJECT_NAME}',
  industry: 'Featured Project',
  description: '{FEATURED_PROJECT_DESCRIPTION}',
  image: '{FEATURED_PROJECT_IMAGE}',
  website: '{FEATURED_PROJECT_URL}',
};
