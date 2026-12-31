import type { LucideIcon } from 'lucide-react';
import {
  Briefcase,
  Droplets,
  Eraser,
  HardHat,
  Leaf,
  MousePointer2,
  Scissors,
  Sparkles,
  Utensils,
  Wind,
  Wrench,
} from 'lucide-react';

export type CategoryDef = {
  id: string;
  slug: string;
  name: string;
  icon: LucideIcon;
  color: string;
  bg: string;
  cardEyebrow: string;
  cardDescription: string;
  pageH1: string;
  pageIntro: string;
  seoTitle: string;
  seoDescription: string;
};

export const categories: CategoryDef[] = [
  {
    id: 'plumbers',
    slug: 'plumbers',
    name: 'Plumbers',
    icon: Droplets,
    color: 'text-blue-500',
    bg: 'bg-blue-50',
    cardEyebrow: 'Plumber website design',
    cardDescription:
      'Emergency call buttons, service areas, and quote requests built for plumbing contractors who want more Google leads.',
    pageH1: 'Plumber website design & lead generation',
    pageIntro:
      'Request a professional plumber website with clear service pages, online booking or quote forms, and mobile-first design so homeowners find you on Google.',
    seoTitle: 'Plumber Website Design | Request a Quote | Vincent Web Agency',
    seoDescription:
      'Plumber website design with SEO, booking, and lead forms. Local business web developer for plumbing contractors — get a free preview.',
  },
  {
    id: 'barbers',
    slug: 'barbers',
    name: 'Barbers',
    icon: Scissors,
    color: 'text-orange-500',
    bg: 'bg-orange-50',
    cardEyebrow: 'Barbershop & salon website design',
    cardDescription:
      'Showcase cuts, stylists, and online booking — tailored for barbershops competing in local search.',
    pageH1: 'Barbershop website design & online booking',
    pageIntro:
      'Get a barber or salon website design that highlights your brand, integrates your booking system, and converts Instagram traffic into appointments.',
    seoTitle: 'Salon & Barber Website Design | Booking-Ready Sites',
    seoDescription:
      'Salon website design and barbershop sites with booking integration. Website developer for small business — request your quote.',
  },
  {
    id: 'restaurants',
    slug: 'restaurants',
    name: 'Restaurants',
    icon: Utensils,
    color: 'text-red-500',
    bg: 'bg-red-50',
    cardEyebrow: 'Restaurant website design',
    cardDescription:
      'Menus, reservations, and online ordering links optimized so diners choose your restaurant from Google Maps and search.',
    pageH1: 'Restaurant website design that drives reservations',
    pageIntro:
      'Restaurant website design with menu sections, reservation CTAs, and mobile layouts for guests searching on their phones.',
    seoTitle: 'Restaurant Website Design | Menus, SEO & Ordering',
    seoDescription:
      'Restaurant website design with lead generation and modern UX. Local business website developer — start your project.',
  },
  {
    id: 'auto-repair',
    slug: 'auto-repair',
    name: 'Auto Repair',
    icon: Wrench,
    color: 'text-slate-700',
    bg: 'bg-slate-100',
    cardEyebrow: 'Auto shop websites',
    cardDescription:
      'Trust-building layouts for repair shops: services, certifications, and click-to-call for “mechanic near me” searches.',
    pageH1: 'Auto repair shop website design',
    pageIntro:
      'We build auto repair websites that highlight services, warranties, and towing — structured for local SEO and phone calls.',
    seoTitle: 'Auto Repair Website Design | Local SEO for Shops',
    seoDescription:
      'Auto repair website design for more calls from Google. Small business website developer — request a free preview.',
  },
  {
    id: 'construction',
    slug: 'construction',
    name: 'Construction',
    icon: HardHat,
    color: 'text-yellow-600',
    bg: 'bg-yellow-50',
    cardEyebrow: 'Construction company website',
    cardDescription:
      'Project galleries, quote requests, and credibility blocks for contractors bidding local jobs.',
    pageH1: 'Construction company website design',
    pageIntro:
      'Construction company websites with portfolio sections, lead capture, and messaging that speaks to homeowners and commercial clients.',
    seoTitle: 'Construction Company Website | Contractor Web Design',
    seoDescription:
      'Construction company website design with lead generation forms. Website developer for small business — get a quote.',
  },
  {
    id: 'hvac',
    slug: 'hvac',
    name: 'HVAC',
    icon: Wind,
    color: 'text-sky-600',
    bg: 'bg-sky-50',
    cardEyebrow: 'HVAC website design',
    cardDescription:
      'HVAC websites designed for emergency service calls, replacement estimates, maintenance plans, and stronger local search visibility.',
    pageH1: 'HVAC website design & lead generation',
    pageIntro:
      'Request a professional HVAC website with heating & cooling service pages, seasonal financing highlights, and mobile-first quote forms.',
    seoTitle: 'HVAC Website Design | Request a Quote | Vincent Web Agency',
    seoDescription:
      'HVAC website design with local SEO, emergency call buttons, and quote forms for heating and cooling contractors.',
  },
  {
    id: 'landing-pages',
    slug: 'landing-pages',
    name: 'Landing Pages',
    icon: MousePointer2,
    color: 'text-purple-600',
    bg: 'bg-purple-50',
    cardEyebrow: 'Lead generation websites',
    cardDescription:
      'High-converting landing pages for ads and campaigns — focused on one goal: leads, signups, or bookings.',
    pageH1: 'Lead generation websites & landing pages',
    pageIntro:
      'Launch lead generation websites and campaign landing pages with fast load times, clear CTAs, and tracking-ready layouts.',
    seoTitle: 'Lead Generation Websites & Landing Page Design',
    seoDescription:
      'Lead generation website design for paid and organic traffic. Booking system website options — request a quote.',
  },
  {
    id: 'landscaping',
    slug: 'landscaping',
    name: 'Landscaping',
    icon: Leaf,
    color: 'text-green-600',
    bg: 'bg-green-50',
    cardEyebrow: 'Landscaping business websites',
    cardDescription:
      'Seasonal services, service areas, and photo galleries that help landscaping crews win local searches.',
    pageH1: 'Landscaping company website design',
    pageIntro:
      'Landscaping websites with service lists, galleries, and quote forms — built for homeowners searching in your area.',
    seoTitle: 'Landscaping Website Design | Local Service Sites',
    seoDescription:
      'Landscaping website design for lawn and hardscape businesses. Local business website developer — contact us today.',
  },
  {
    id: 'nail-salons',
    slug: 'nail-salons',
    name: 'Nail Salons',
    icon: Sparkles,
    color: 'text-pink-500',
    bg: 'bg-pink-50',
    cardEyebrow: 'Nail salon website design',
    cardDescription:
      'Elegant layouts for services, pricing, and booking links — ideal for salons competing on style and convenience.',
    pageH1: 'Nail salon website design & booking',
    pageIntro:
      'Salon website design for nail studios: service menus, gallery space, and integration with your booking system website workflow.',
    seoTitle: 'Nail Salon Website Design | Salon Website Design',
    seoDescription:
      'Nail salon website design with booking and gallery features. Website developer near me friendly — request a quote.',
  },
  {
    id: 'cleaners',
    slug: 'cleaners',
    name: 'Cleaners',
    icon: Eraser,
    color: 'text-cyan-500',
    bg: 'bg-cyan-50',
    cardEyebrow: 'Cleaning service websites',
    cardDescription:
      'Recurring service plans, service area maps, and trust badges for residential and commercial cleaners.',
    pageH1: 'Cleaning company website design',
    pageIntro:
      'Cleaning service websites with quote forms and recurring-plan CTAs — optimized for “cleaning company near me” intent.',
    seoTitle: 'Cleaning Service Website Design | Lead Gen Sites',
    seoDescription:
      'Cleaning company website design for local leads. Small business website developer — start your website request.',
  },
  {
    id: 'other',
    slug: 'other',
    name: 'Other',
    icon: Briefcase,
    color: 'text-slate-700',
    bg: 'bg-slate-100',
    cardEyebrow: 'Custom business website',
    cardDescription:
      'Tell us your business type and goals — perfect if your industry is not listed.',
    pageH1: 'Custom website design for your business',
    pageIntro:
      'Choose Other and describe your business so we can build a tailored website solution.',
    seoTitle: 'Other Business Website Design | Custom Industry Website',
    seoDescription:
      'Custom business website design for industries not listed. Enter your category, business details, and project goals to get a tailored quote.',
  },
];

const slugSet = new Set(categories.map((c) => c.slug));

export function getCategoryBySlug(slug: string): CategoryDef | undefined {
  return categories.find((c) => c.slug === slug);
}

export function isIndustrySlug(slug: string): boolean {
  return slugSet.has(slug);
}
