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
  'Construction',
];

export const portfolioProjects: PortfolioProject[] = [
  {
    name: 'Vincent Plumbing',
    industry: 'Plumbing',
    description: 'Modern plumbing website designed to generate service calls and estimate requests.',
    image: '/assets/portfolio/plumbing.png',
    website: 'https://vincentplumbing.vercel.app',
  },
  {
    name: 'Vincent Barber Shop',
    industry: 'Barber Shop',
    description: 'Premium barber shop website featuring modern branding and appointment booking.',
    image: '/assets/portfolio/babershop.png',
    website: 'https://vincent-babershop.vercel.app',
  },
  {
    name: 'Vincent Landscaping',
    industry: 'Landscaping',
    description: 'Professional landscaping website focused on quote requests and project showcases.',
    image: '/assets/portfolio/landscaping.png',
    website: 'https://vincent-landscaping.vercel.app/',
  },
  {
    name: 'Vincent Restaurant',
    industry: 'Restaurant',
    description: 'Modern restaurant website designed to showcase the menu and drive reservations.',
    image: '/assets/vincent-restaurant.png',
    website: 'https://vincent-restaurant.vercel.app',
  },
  {
    name: 'Vincent Construction',
    industry: 'Construction',
    description: 'Professional construction website built to showcase projects and generate quote requests.',
    image: '/assets/vincent-construction.png',
    website: 'https://vincent-construction.vercel.app',
  },
];

export const featuredProject: PortfolioProject = {
  name: 'Vincent Landscaping',
  industry: 'Landscaping Website',
  description:
    'Vincent Landscaping is a modern, conversion-focused landscaping website designed to help landscaping businesses attract more customers, showcase completed projects, and generate quote requests online. The website features a clean design, strong calls-to-action, mobile responsiveness, and a professional gallery to build trust with potential clients.',
  image: '/assets/portfolio/featured.png',
  website: 'https://vincent-landscaping.vercel.app/',
};
