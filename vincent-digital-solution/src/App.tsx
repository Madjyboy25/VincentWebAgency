/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, ReactNode, useRef, ChangeEvent, FormEvent } from 'react';
import { Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  Phone,
  Mail,
  Globe,
  Layout,
  Target,
  CheckCircle,
  MessageSquare,
  Menu,
  X,
  ArrowRight,
  Search,
  Instagram,
  Facebook,
  ChevronDown,
  Leaf,
  Hammer,
  Wrench,
  Zap,
  Wind,
  House,
  Sparkles,
  UtensilsCrossed,
  Scissors,
  Car,
  Building2,
  Stethoscope,
  Scale,
  Dumbbell,
  Truck,
  Baby,
  Camera,
  Store,
  RefreshCw,
  MapPinned,
  CalendarCheck,
  ShoppingCart,
  Server,
  Gauge,
  Images,
  Bot,
  LineChart,
  BadgeDollarSign,
  Handshake,
  LifeBuoy,
  ShieldCheck,
  Rocket,
  Eye,
  Brush,
  LogOut,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import vincentLogo from './assets/VincentWebAgency.png';
import IntakeFormView from './components/IntakeFormView';
import PortfolioCard from './components/PortfolioCard';
import TrackProjectPage from './components/projects/TrackProjectPage';
import AdminReferralDashboard from './components/referral/AdminReferralDashboard';
import MemberReferralDashboardPage from './components/referral/MemberReferralDashboardPage';
import ReferralProgramPage from './components/referral/ReferralProgramPage';
import { useAuth } from './context/AuthContext';
import { categories, getCategoryBySlug, isIndustrySlug } from './data/categories';
import { getLocationBySlug, isLocationSlug, locations } from './data/locations';
import { featuredProject, portfolioCategories, portfolioProjects } from './data/portfolio';
import { PageSeo } from './seo/PageSeo';
import { getMapsEmbedUrl, getServiceArea, getSiteUrl, SITE_NAME } from './seo/site';
import { submitWebsiteForm } from './services/formSubmissionService';

const SectionHeading = ({ children, light = false }: { children: ReactNode, light?: boolean }) => (
  <motion.h2 
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    className={`text-3xl md:text-4xl font-display font-bold mb-6 ${light ? 'text-white' : 'text-slate-900'}`}
  >
    {children}
  </motion.h2>
);

const ServiceCard = ({ icon: Icon, title, description, delay }: { icon: any, title: string, description: string, delay: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    transition={{ delay }}
    className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
  >
    <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mb-6 text-orange-600">
      <Icon size={24} />
    </div>
    <h3 className="text-xl font-display font-bold mb-3 text-slate-900">{title}</h3>
    <p className="text-slate-600 leading-relaxed">{description}</p>
  </motion.div>
);

const FeatureItem = ({ text }: { text: string }) => (
  <div className="flex items-start gap-3 mb-4">
    <div className="mt-1 text-orange-500">
      <CheckCircle size={18} />
    </div>
    <span className="text-slate-700 font-medium">{text}</span>
  </div>
);

const whoWeHelpCards: { title: string; description: string; icon: any }[] = [
  { title: 'Landscaping Companies', description: 'Showcase completed projects, capture quote requests, and help homeowners choose your team with confidence.', icon: Leaf },
  { title: 'Construction Companies', description: 'Highlight your builds, credentials, and process to win more estimate requests from residential and commercial clients.', icon: Hammer },
  { title: 'Plumbing Companies', description: 'Turn urgent searches into booked jobs with service pages, trust signals, and fast contact options.', icon: Wrench },
  { title: 'Electrical Contractors', description: 'Present certifications, service coverage, and expertise to drive high-intent calls and form leads.', icon: Zap },
  { title: 'HVAC Companies', description: 'Promote seasonal services, financing options, and maintenance plans to generate year-round inquiries.', icon: Wind },
  { title: 'Roofing Contractors', description: 'Use project galleries and warranty-focused messaging to build trust and increase inspection requests.', icon: House },
  { title: 'Cleaning Services', description: 'Show packages, before-and-after results, and easy booking to convert local visitors into recurring clients.', icon: Sparkles },
  { title: 'Restaurants & Cafes', description: 'Drive reservations and online orders with menu-focused pages that look great on mobile.', icon: UtensilsCrossed },
  { title: 'Hair Salons & Barbershops', description: 'Feature your work, services, and availability to attract regular bookings from nearby customers.', icon: Scissors },
  { title: 'Beauty & Nail Salons', description: 'Showcase treatments and style portfolios while making appointment requests simple and fast.', icon: Brush },
  { title: 'Auto Repair Shops', description: 'Build trust with service details, reviews, and clear calls-to-action that turn searches into calls.', icon: Car },
  { title: 'Car Detailing Services', description: 'Display visual transformations and package pricing to drive more high-value detailing bookings.', icon: Car },
  { title: 'Real Estate Agencies', description: 'Strengthen your brand with conversion-focused pages that generate buyer and seller leads.', icon: Building2 },
  { title: 'Medical & Dental Clinics', description: 'Provide a professional online presence that improves credibility and increases appointment requests.', icon: Stethoscope },
  { title: 'Law Firms', description: 'Position your firm as trusted and accessible with service pages built for consultation inquiries.', icon: Scale },
  { title: 'Fitness Gyms & Personal Trainers', description: 'Convert interest into memberships and consultations with programs, testimonials, and booking flows.', icon: Dumbbell },
  { title: 'Moving Companies', description: 'Capture moving leads with clear service areas, quote forms, and trust-focused content.', icon: Truck },
  { title: 'Childcare Centers', description: 'Build parent confidence with clear program information, safety messaging, and tour request forms.', icon: Baby },
  { title: 'Photography Studios', description: 'Show your portfolio, specialties, and pricing in a way that drives more session bookings.', icon: Camera },
  { title: 'Local Retail Stores', description: 'Help local shoppers discover products, promotions, and store details that increase foot traffic.', icon: Store },
];

const serviceCards: { title: string; description: string; icon: any }[] = [
  { title: 'Custom Website Design', description: 'Get a unique website tailored to your services, audience, and goals so your business stands out locally.', icon: Layout },
  { title: 'Website Redesign', description: 'Upgrade outdated websites into modern, trust-building experiences that convert more visitors into leads.', icon: RefreshCw },
  { title: 'Mobile-Friendly Websites', description: 'Deliver a seamless phone experience so customers can call, book, or request quotes instantly.', icon: Globe },
  { title: 'Local SEO Optimization', description: 'Improve search visibility for service keywords your ideal customers use in your city.', icon: Search },
  { title: 'Google Business Profile Optimization', description: 'Strengthen your local presence so your business appears more often in map and local pack results.', icon: MapPinned },
  { title: 'Online Appointment Booking Systems', description: 'Let customers schedule directly from your site to reduce friction and increase booked jobs.', icon: CalendarCheck },
  { title: 'Online Ordering Systems', description: 'Enable direct online orders with a smooth experience that drives more revenue for food businesses.', icon: ShoppingCart },
  { title: 'Contact & Lead Generation Forms', description: 'Capture high-intent leads with strategic forms built to increase completed submissions.', icon: MessageSquare },
  { title: 'Business Email Setup', description: 'Use professional branded email addresses that build trust with new customers.', icon: Mail },
  { title: 'Domain & Website Hosting', description: 'Secure reliable hosting and domain setup to keep your website stable and accessible.', icon: Server },
  { title: 'Website Maintenance & Support', description: 'Keep your site updated, secure, and running smoothly while you focus on your business.', icon: LifeBuoy },
  { title: 'Website Speed Optimization', description: 'Reduce load times to improve user experience, SEO performance, and conversion rates.', icon: Gauge },
  { title: 'Portfolio & Gallery Websites', description: 'Showcase your work with polished galleries that build trust and attract premium clients.', icon: Images },
  { title: 'Landing Pages', description: 'Launch focused pages for ads and promotions that are designed to generate more leads.', icon: Target },
  { title: 'E-commerce Websites', description: 'Sell products online with conversion-ready stores built for local and regional growth.', icon: ShoppingCart },
  { title: 'AI Chatbot Integration', description: 'Respond to visitors instantly, answer common questions, and capture leads around the clock.', icon: Bot },
  { title: 'Analytics & Performance Tracking', description: 'Track traffic, leads, and user behavior to make smarter decisions and improve ROI.', icon: LineChart },
];

const whyChooseCards: { title: string; description: string; icon: any }[] = [
  { title: 'Modern & Professional Designs', description: 'Your brand gets a premium look that builds trust from the first visit.', icon: Layout },
  { title: 'Mobile-First Development', description: 'Every page is crafted for phone users where most local traffic happens.', icon: Globe },
  { title: 'Fast Loading Websites', description: 'Speed-focused builds keep visitors engaged and improve conversion potential.', icon: Gauge },
  { title: 'SEO Optimized', description: 'Pages are structured to rank for relevant local service searches in your market.', icon: Search },
  { title: 'Affordable Pricing', description: 'Flexible project options are built for small business budgets and real growth goals.', icon: BadgeDollarSign },
  { title: 'Personalized Service', description: 'You get one-on-one collaboration and clear communication through the whole process.', icon: Handshake },
  { title: 'Ongoing Support', description: 'We stay available after launch for updates, guidance, and improvements.', icon: LifeBuoy },
  { title: 'Secure & Reliable', description: 'Best-practice setup keeps your site dependable, stable, and protected.', icon: ShieldCheck },
  { title: 'Built to Generate Leads', description: 'Design and copy decisions are focused on calls, quote requests, and bookings.', icon: Rocket },
  { title: 'Free Website Preview', description: 'See a professional concept for your business before committing to the full build.', icon: Eye },
];

const homePortfolioProjects = [
  {
    name: 'Cherishgel African Braiding Salon',
    category: 'Salon Website Design',
    description: 'A beauty-focused website concept designed to showcase styles, build trust, and increase appointment requests.',
    image: '/assets/portfolio/babershop.png',
    website: 'https://vincent-babershop.vercel.app',
  },
  {
    name: 'Vincent Restaurant',
    category: 'Restaurant Website Design',
    description: 'A modern restaurant experience built to highlight menu items, improve credibility, and drive reservations.',
    image: '/assets/vincent-restaurant.png',
    website: 'https://vincent-restaurant.vercel.app',
  },
  {
    name: 'Vincent Construction',
    category: 'Construction Website Design',
    description: 'A contractor-focused layout built to showcase completed projects and generate quote requests from local prospects.',
    image: '/assets/vincent-construction.png',
    website: 'https://vincent-construction.vercel.app',
  },
];



export default function App() {
  const { user, signOutUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname.replace(/\/+$/, '') || '/';
  const slug = pathname !== '/' ? pathname.replace(/^\//, '') : '';
  const slugValid = Boolean(slug && isIndustrySlug(slug));
  const locationValid = Boolean(slug && isLocationSlug(slug));
  const onHome = pathname === '/' || pathname === '/contact';
  const isPortfolio = pathname === '/portfolio';
  const isReferralProgram =
    pathname === '/referral-program' || pathname === '/referrals';
  const isReferralDashboard = pathname === '/referral-dashboard';
  const isAdminProjects = pathname === '/admin/projects';
  const isAdminForms = pathname === '/admin/forms' || pathname === '/admin/inquiries';
  const isAdminReferrals = pathname === '/admin/referrals' || pathname === '/admin';
  const isTrackProject =
    pathname === '/track-project' ||
    pathname === '/track' ||
    pathname === '/track-my-project';
  const isLocationPage = locationValid;
  const isFormsPage = pathname === '/form' || pathname === '/forms';
  const showIntake = isFormsPage || slugValid;
  const intakeCategory = slugValid ? slug : null;
  const locationPage = locationValid ? getLocationBySlug(slug) : undefined;
  const categoryPage = slugValid ? getCategoryBySlug(slug) : undefined;

  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    websiteType: '',
    otherWebsiteType: '',
    business: '',
    referralCode: '',
    website_hp: ''
  });
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isContactSubmitting, setIsContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const scrollToHash = (hash: string) => {
    const id = hash.replace('#', '');
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  const handleNavLinkClick = (link: { name: string; href: string; to?: string }) => {
    setIsMenuOpen(false);
    if (link.to) {
      // If navigating to the portfolio page, open the page and scroll to the cards
      if (link.to === '/portfolio') {
        navigate('/portfolio');
        setTimeout(() => {
          document.getElementById('portfolio-cards')?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
        return;
      }
      if (link.to === '/contact') {
        navigate('/contact');
        return;
      }
      navigate(link.to);
      if (link.to === '/') window.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (link.href === '#') {
      if (!onHome) navigate('/');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (link.href.startsWith('#')) {
      if (!onHome) {
        navigate(`/${link.href}`);
        setTimeout(() => scrollToHash(link.href), 120);
      } else {
        scrollToHash(link.href);
      }
    }
  };

  const scrollToContact = () => {
    setIsMenuOpen(false);
    navigate('/contact');
  };

  const handleGlobalLogout = async () => {
    setIsMenuOpen(false);
    try {
      await signOutUser();
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setIsContactSubmitting(true);

    const resolvedWebsiteType =
      formData.websiteType === 'Other' ? formData.otherWebsiteType.trim() : formData.websiteType;

    try {
      await submitWebsiteForm({
        formType: 'contact',
        categorySlug: 'contact',
        categoryName: 'Contact Form',
        fullName: formData.name.trim(),
        businessName: formData.business.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        referralCode: formData.referralCode.trim().toUpperCase(),
        sourcePath: pathname || '/',
        answers: [
          ...(resolvedWebsiteType
            ? [{ label: 'Website Type Requested', value: resolvedWebsiteType }]
            : []),
        ],
        website_hp: formData.website_hp,
      });

      setIsSubmitted(true);
      setFormData({
        name: '',
        phone: '',
        email: '',
        websiteType: '',
        otherWebsiteType: '',
        business: '',
        referralCode: '',
        website_hp: ''
      });
    } catch (error) {
      console.error('Submission error:', error);
      setContactError(
        error instanceof Error
          ? error.message
          : 'Unable to send your message right now. Please try again or call 862-335-4700.'
      );
    } finally {
      setIsContactSubmitting(false);
    }
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'form') {
      navigate('/forms', { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (pathname === '/contact') {
      setTimeout(() => {
        document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
        nameInputRef.current?.focus();
      }, 0);
    }
  }, [pathname]);

  useEffect(() => {
    if (onHome && location.hash) {
      const id = location.hash.replace('#', '');
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 0);
    }
  }, [onHome, location.hash, pathname]);

  const navLinks: { name: string; href?: string; to?: string }[] = [
    { name: 'Home', to: '/' },
    { name: 'Portfolio', to: '/portfolio' },
    { name: 'Services', href: '#services' },
    { name: 'Who We Help', href: '#who-we-help' },
    { name: 'Pricing', href: '#pricing' },
    { name: 'About', href: '#about' },
    { name: 'Track My Project', to: '/track-project' },
    { name: 'Referral Program', to: '/referral-program' },
    { name: 'Contact', to: '/contact' },
    { name: 'Forms', to: '/forms' },
  ];

  if (
    pathname !== '/' &&
    pathname !== '/portfolio' &&
    pathname !== '/form' &&
    pathname !== '/forms' &&
    pathname !== '/contact' &&
    !isTrackProject &&
    !isReferralProgram &&
    !isReferralDashboard &&
    !isAdminReferrals &&
    !isAdminProjects &&
    !isAdminForms &&
    !slugValid &&
    !locationValid
  ) {
    return <Navigate to="/" replace />;
  }

  const area = getServiceArea();
  const siteUrl = getSiteUrl();
  const mapsUrl = getMapsEmbedUrl();

  const searchLower = searchQuery.trim().toLowerCase();
  const filteredProjects = portfolioProjects.filter((project) => {
    const matchesCategory = activeCategory === 'All' || project.industry === activeCategory;
    const matchesSearch = [project.name, project.industry]
      .join(' ')
      .toLowerCase()
      .includes(searchLower);
    return matchesCategory && (searchLower.length === 0 || matchesSearch);
  });

  const homeTitle = `${SITE_NAME} | Website Designer For Local Service Businesses`;
  const homeDesc = `Website designer and web design agency for local service businesses. We build small business website design systems, mobile-friendly websites, and local SEO services across ${area}.`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${siteUrl}/#organization`,
      name: SITE_NAME,
      url: siteUrl,
      description: homeDesc,
      areaServed: [
        'New Jersey',
        'Newark',
        'Jersey City',
        'Paterson',
        'Elizabeth',
        'Edison',
        'Woodbridge',
      ],
      telephone: '+18623354700',
      email: 'vincentwebagency@gmail.com',
      priceRange: '$$',
      sameAs: [
        'https://www.instagram.com/vincentwebagency/',
        'https://www.facebook.com/vincentwebagency',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      url: siteUrl,
      name: SITE_NAME,
      inLanguage: 'en-US',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${siteUrl}/portfolio?search={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-orange-100 selection:text-orange-900 flex flex-col">
      {/* Navigation */}
      <nav
        className={`sticky top-0 left-0 right-0 z-50 transition-all duration-300 bg-white/90 backdrop-blur-md border-b border-slate-100 px-4 md:px-6 xl:px-8 py-3 flex justify-between items-center gap-4 xl:gap-6 shrink-0`}
      >
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          <Link to="/" className="shrink-0" aria-label={`${SITE_NAME} home`}>
            <img
              src={vincentLogo}
              alt="Vincent Web Agency — local business website design and lead generation"
              className="h-9 w-auto max-w-[min(180px,40vw)] md:h-10 md:max-w-[200px] object-contain object-left shrink-0"
              loading="lazy"
              decoding="async"
              width={240}
              height={48}
            />
          </Link>
          <div className="flex flex-col md:flex-row md:items-center leading-tight md:gap-1.5 whitespace-nowrap">
            <span className="font-black text-sm md:text-lg xl:text-xl tracking-tight text-blue-950 font-display uppercase md:normal-case">
              Vincent
            </span>
            <span className="font-bold text-[10px] md:text-lg xl:text-xl tracking-tight text-blue-700 font-display uppercase md:normal-case md:font-medium">
              Web Agency
            </span>
          </div>
        </div>

        {/* Desktop Nav Links — Elegant Two-Row Centered Stack */}
        <div className="hidden lg:flex flex-col items-center justify-center gap-1.5 min-w-0">
          {[
            [
              { name: 'Home', to: '/' },
              { name: 'Portfolio', to: '/portfolio' },
              { name: 'Services', href: '#services' },
              { name: 'About', href: '#about' },
              { name: 'Contact', to: '/contact' },
              { name: 'Forms', to: '/forms' },
            ],
            [
              { name: 'Who We Help', href: '#who-we-help' },
              { name: 'Pricing', href: '#pricing' },
              { name: 'Track My Project', to: '/track-project' },
              { name: 'Referral Program', to: '/referral-program' },
            ],
          ].map((row, rowIdx) => (
            <div
              key={rowIdx}
              className={`flex items-center justify-center gap-x-5 xl:gap-x-7 text-[11px] font-extrabold uppercase tracking-[0.12em] ${
                rowIdx === 0
                  ? 'text-slate-600'
                  : 'text-slate-500 pt-1.5 border-t border-slate-100'
              }`}
            >
              {row.map((link) => {
                const isActive =
                  Boolean(link.to) &&
                  (link.to === pathname ||
                    (link.to === '/track-project' && isTrackProject) ||
                    (link.to === '/forms' && (isFormsPage || slugValid)) ||
                    (link.to === '/referral-program' &&
                      (isReferralProgram ||
                        isReferralDashboard ||
                        isAdminReferrals ||
                        isAdminProjects ||
                        isAdminForms)));

                return link.to ? (
                  <Link
                    key={link.name}
                    to={link.to}
                    className={`inline-flex items-center whitespace-nowrap leading-none py-0.5 hover:text-blue-600 transition-colors ${
                      isActive ? 'text-blue-600' : ''
                    }`}
                  >
                    {link.name}
                  </Link>
                ) : (
                  <button
                    key={link.name}
                    type="button"
                    onClick={() => handleNavLinkClick(link as { name: string; href: string })}
                    className="inline-flex items-center whitespace-nowrap leading-none py-0.5 hover:text-blue-600 transition-colors uppercase cursor-pointer"
                  >
                    {link.name}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 md:gap-2.5 shrink-0">
          {user && (
            <button
              type="button"
              onClick={handleGlobalLogout}
              className="px-3 py-2 md:px-3.5 md:py-2 bg-white border border-slate-200 text-slate-700 rounded-full text-[10px] md:text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 hover:border-red-300 hover:text-red-700 transition-all cursor-pointer whitespace-nowrap"
            >
              <LogOut size={13} />
              <span>Log Out</span>
            </button>
          )}
          <a
            href="tel:8623354700"
            className="px-4 py-2 md:px-5 md:py-2.5 bg-blue-950 text-white rounded-full text-[10px] md:text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-blue-950/20 hover:bg-blue-900 transition-all active:scale-95 whitespace-nowrap"
          >
            <Phone size={14} />
            <span className="hidden xs:inline">Call Now</span>
          </a>

          <button
            className="w-9 h-9 md:w-10 md:h-10 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center text-slate-600 hover:bg-white hover:border-blue-200 lg:hidden transition-all"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label="Toggle Menu"
          >
            {isMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-x-0 top-[73px] z-40 bg-white border-b border-slate-200 p-6 lg:hidden shadow-xl"
          >
            <div className="flex flex-col gap-4">
              {navLinks.map((link) =>
                link.to ? (
                  <Link
                    key={link.name}
                    to={link.to}
                    onClick={() => setIsMenuOpen(false)}
                    className={`text-left text-lg font-bold hover:text-orange-500 ${
                      link.to === pathname ? 'text-orange-500' : 'text-slate-900'
                    }`}
                  >
                    {link.name}
                  </Link>
                ) : (
                  <button
                    key={link.name}
                    type="button"
                    onClick={() => handleNavLinkClick(link as { name: string; href: string })}
                    className="text-left text-lg font-bold hover:text-orange-500 text-slate-900"
                  >
                    {link.name}
                  </button>
                ),
              )}
              <button 
                onClick={scrollToContact}
                className="bg-orange-500 text-white text-center py-4 rounded-xl font-bold text-lg mt-2"
              >
                Get Started
              </button>
              {user && (
                <button
                  type="button"
                  onClick={handleGlobalLogout}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-bold py-3 hover:border-red-300 hover:text-red-700 transition-colors cursor-pointer"
                >
                  <LogOut size={18} />
                  Log Out ({user.email})
                </button>
              )}
              <a 
                href="tel:8623354700"
                className="flex items-center justify-center gap-2 text-slate-600 font-bold py-3 mt-2 border-t border-slate-100"
              >
                <Phone size={18} />
                Call Now
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-grow p-4 lg:p-6">
        {onHome && (
          <>
            <PageSeo
              title={homeTitle}
              description={homeDesc}
              keywords="Website Designer, Web Design Agency, Small Business Website Design, Local Business Websites, Professional Website Design, Mobile-Friendly Websites, Local SEO Services, Restaurant Website Design, Construction Website Design, Landscaping Website Design, Plumbing Website Design, Salon Website Design"
            />
            <Helmet>
              <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
            </Helmet>
          <div className="flex flex-col gap-4 lg:gap-6">
            {/* HERO SECTION - full width on desktop (stacked above bento, same order as mobile) */}
            <div className="w-full flex flex-col justify-center bg-blue-950 rounded-[2.5rem] p-8 md:p-12 text-white relative overflow-hidden min-h-[400px] lg:min-h-0">
              <div className="absolute top-0 right-0 w-64 h-64 bg-blue-900 rounded-full -mr-20 -mt-20 opacity-30 blur-3xl"></div>
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-orange-500/10 rounded-full -ml-16 -mb-16 opacity-30 blur-2xl"></div>
              
              <div className="relative z-10">
                <motion.span 
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="uppercase tracking-[0.2em] text-orange-400 font-extrabold text-[10px] md:text-xs mb-6 block"
                >
                  Helping local businesses grow online
                </motion.span>
                <motion.h1 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="text-4xl md:text-5xl xl:text-6xl font-extrabold leading-[1.1] mb-8 font-display"
                >
                  Get More Calls For Your Business From <span className="text-orange-500 underline decoration-4 underline-offset-8">Google</span>
                </motion.h1>
                <motion.p 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-blue-100 text-lg md:text-xl mb-10 leading-relaxed font-medium max-w-lg"
                >
                  We build modern websites that turn local searches into real customers.
                </motion.p>
                
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="flex flex-col gap-4"
                >
                  <button 
                    onClick={scrollToContact}
                    className="w-full py-5 bg-orange-500 hover:bg-orange-600 text-white font-extrabold rounded-2xl text-lg shadow-2xl shadow-orange-950/40 transition-all hover:scale-[1.02] active:scale-95 text-center flex items-center justify-center gap-3"
                  >
                    Get Free Website Preview
                    <ArrowRight size={20} />
                  </button>
                  <div className="flex items-center justify-center gap-2 text-blue-300 text-sm font-bold">
                    <CheckCircle size={16} className="text-orange-500" />
                    No pressure. No commitment.
                  </div>
                </motion.div>
              </div>
            </div>

            {/* BENTO GRID - below hero on all breakpoints */}
            <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-rows-2 lg:grid-cols-2 gap-4 lg:gap-6">
              
              {/* SERVICES PREVIEW */}
              <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col justify-between group">
                <div>
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="font-extrabold text-blue-950 text-xl font-display uppercase tracking-wider">Our Services</h2>
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 group-hover:text-blue-600 transition-colors">
                      <Layout size={20} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pb-4">
                    {serviceCards.slice(0, 6).map((s) => (
                      <div key={s.title} className="p-4 bg-slate-50 rounded-2xl hover:bg-blue-50 transition-colors border border-transparent hover:border-blue-100 cursor-default">
                        <div className="text-blue-900 mb-1 font-extrabold text-sm">{s.title}</div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">Local Business Growth</div>
                      </div>
                    ))}
                  </div>
                </div>
                <button type="button" onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })} className="text-blue-600 font-bold text-sm flex items-center gap-2 hover:gap-3 transition-all mt-4">
                  Explore all services <ArrowRight size={16} />
                </button>
              </div>

              {/* WHO WE HELP PREVIEW */}
              <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-extrabold text-blue-950 text-xl font-display uppercase tracking-wider">Who We Help</h2>
                  <Target size={20} className="text-slate-300" />
                </div>
                <p className="text-sm font-bold text-slate-400 mb-8 uppercase tracking-tight">Specialized for local service businesses.</p>
                <div className="flex flex-wrap gap-2 mb-8">
                  {whoWeHelpCards.slice(0, 10).map(({ title }) => (
                    <span
                      key={title}
                      className="px-4 py-2 bg-blue-50 text-blue-800 text-[11px] font-extrabold rounded-xl uppercase tracking-wider border border-blue-100/50 hover:bg-blue-100 hover:border-blue-200 transition-colors"
                    >
                      {title}
                    </span>
                  ))}
                </div>
                <button type="button" onClick={() => document.getElementById('who-we-help')?.scrollIntoView({ behavior: 'smooth' })} className="text-blue-600 font-bold text-sm flex items-center gap-2 hover:gap-3 transition-all mt-4">
                  See all industries <ArrowRight size={16} />
                </button>
                <div className="mt-auto bg-slate-900 rounded-2xl p-4 flex items-center gap-4 text-white">
                  <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center shrink-0">
                    <Search size={18} />
                  </div>
                  <p className="text-[11px] font-bold leading-tight uppercase">
                    If people search for your service <span className="text-orange-400">on Google</span>, we can help you win.
                  </p>
                </div>
              </div>

              {/* FREE PREVIEW SECTION */}
              <div className="bg-orange-500 p-8 rounded-[2.5rem] text-white flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
                <div className="relative z-10">
                  <h3 className="text-2xl font-extrabold mb-4 font-display leading-tight">See Your Website<br />Before You Pay</h3>
                  <p className="text-sm font-bold text-orange-50 opacity-90 leading-relaxed mb-6">
                    We create a free preview of your business website so you can see exactly how it will look. Risk-free.
                  </p>
                </div>
                <button 
                  onClick={scrollToContact}
                  className="relative z-10 w-full lg:w-fit px-8 py-3 bg-white text-orange-600 font-extrabold rounded-xl text-sm uppercase tracking-widest shadow-xl shadow-orange-900/10 hover:shadow-2xl transition-all"
                >
                  Request Free Preview
                </button>
              </div>

              {/* CONTACT SECTION */}
              <div id="contact" className="bg-slate-900 p-8 rounded-[2.5rem] text-white flex flex-col border border-slate-800">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-extrabold text-xl font-display uppercase tracking-wider">Start Growing</h3>
                  <MessageSquare size={20} className="text-slate-700" />
                </div>
                
                {isSubmitted ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex-grow flex flex-col items-center justify-center text-center p-8 bg-blue-900/30 rounded-3xl border border-blue-500/30"
                  >
                    <div className="w-16 h-16 bg-orange-500 rounded-full flex items-center justify-center mb-6">
                      <CheckCircle size={32} className="text-white" />
                    </div>
                    <h4 className="text-2xl font-bold mb-2">Message Sent!</h4>
                    <p className="text-slate-400 text-sm mb-6">
                      Thank you for reaching out. We received your message and will get back to you within 24 hours.
                    </p>
                    <button 
                      onClick={() => setIsSubmitted(false)}
                      className="text-orange-500 font-bold hover:underline text-sm"
                    >
                      Send another message
                    </button>
                  </motion.div>
                ) : (
                  <>
                    <div className="mb-8 space-y-3">
                      <a href="tel:8623354700" className="flex items-center gap-3 text-slate-300 hover:text-orange-500 transition-colors group">
                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center group-hover:bg-orange-500/20">
                          <Phone size={14} className="text-orange-500" />
                        </div>
                        <span className="text-sm font-bold tracking-tight">862-335-4700</span>
                      </a>
                      <a href="mailto:contact@vincentwebagency.com" className="flex items-center gap-3 text-slate-300 hover:text-orange-500 transition-colors group">
                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center group-hover:bg-orange-500/20">
                          <Mail size={14} className="text-orange-500" />
                        </div>
                        <span className="text-sm font-bold tracking-tight">contact@vincentwebagency.com</span>
                      </a>
                    </div>

                    <form className="grid grid-cols-2 gap-3" onSubmit={handleSubmit}>
                      <input
                        type="text"
                        name="website_hp"
                        tabIndex={-1}
                        autoComplete="off"
                        aria-hidden="true"
                        value={formData.website_hp}
                        onChange={handleInputChange}
                        className="hidden"
                      />
                      {contactError && (
                        <div
                          role="alert"
                          className="col-span-2 rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-semibold text-red-200"
                        >
                          {contactError}
                        </div>
                      )}
                      <input 
                        type="text" 
                        name="name"
                        ref={nameInputRef}
                        placeholder="Your Name" 
                        required
                        value={formData.name}
                        onChange={handleInputChange}
                        className="bg-slate-800/50 border-none rounded-xl p-3.5 text-xs font-bold focus:ring-2 focus:ring-orange-500 outline-none transition-all placeholder:text-slate-500"
                      />
                      <input 
                        type="text" 
                        name="business"
                        placeholder="Business Name" 
                        value={formData.business}
                        onChange={handleInputChange}
                        className="bg-slate-800/50 border-none rounded-xl p-3.5 text-xs font-bold focus:ring-2 focus:ring-orange-500 outline-none transition-all placeholder:text-slate-500"
                      />
                      <input 
                        type="tel" 
                        name="phone"
                        placeholder="Phone Number" 
                        required
                        value={formData.phone}
                        onChange={handleInputChange}
                        className="bg-slate-800/50 border-none rounded-xl p-3.5 text-xs font-bold focus:ring-2 focus:ring-orange-500 outline-none transition-all placeholder:text-slate-500"
                      />
                      <input 
                        type="email" 
                        name="email"
                        placeholder="Email Address" 
                        required
                        value={formData.email}
                        onChange={handleInputChange}
                        className="bg-slate-800/50 border-none rounded-xl p-3.5 text-xs font-bold focus:ring-2 focus:ring-orange-500 outline-none transition-all placeholder:text-slate-500"
                      />
                      <div className="relative col-span-2">
                        <select
                          name="websiteType"
                          required
                          value={formData.websiteType}
                          onChange={handleInputChange}
                          className="w-full bg-slate-800/50 border-none rounded-xl p-3.5 pr-10 text-xs font-bold focus:ring-2 focus:ring-orange-500 outline-none transition-all text-slate-400 appearance-none cursor-pointer"
                        >
                          <option value="" disabled className="bg-slate-900 text-slate-500">What type of website do you want?</option>
                          <option value="Plumbing Website" className="bg-slate-900 text-white">Plumbing Website</option>
                          <option value="Barber Shop Website" className="bg-slate-900 text-white">Barber Shop Website</option>
                          <option value="Restaurant Website" className="bg-slate-900 text-white">Restaurant Website</option>
                          <option value="Auto Repair Website" className="bg-slate-900 text-white">Auto Repair Website</option>
                          <option value="Construction Business Website" className="bg-slate-900 text-white">Construction Business Website</option>
                          <option value="HVAC Website" className="bg-slate-900 text-white">HVAC Website</option>
                          <option value="High-Converting Landing Page" className="bg-slate-900 text-white">High-Converting Landing Page</option>
                          <option value="Landscaping Website" className="bg-slate-900 text-white">Landscaping Website</option>
                          <option value="Nail Salon Website" className="bg-slate-900 text-white">Nail Salon Website</option>
                          <option value="Cleaning Service Website" className="bg-slate-900 text-white">Cleaning Service Website</option>
                          <option value="Other" className="bg-slate-900 text-white">Other</option>
                        </select>
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
                          <ChevronDown size={14} />
                        </div>
                      </div>

                      <AnimatePresence>
                        {formData.websiteType === 'Other' && (
                          <motion.div 
                            initial={{ opacity: 0, height: 0, marginTop: 0 }}
                            animate={{ opacity: 1, height: 'auto', marginTop: 4 }}
                            exit={{ opacity: 0, height: 0, marginTop: 0 }}
                            className="col-span-2 overflow-hidden"
                          >
                            <input 
                              type="text" 
                              name="otherWebsiteType"
                              placeholder="Please specify website type..." 
                              required
                              value={formData.otherWebsiteType}
                              onChange={handleInputChange}
                              className="w-full bg-slate-800/50 border-none rounded-xl p-3.5 text-xs font-bold focus:ring-2 focus:ring-orange-500 outline-none transition-all placeholder:text-slate-500"
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="col-span-2 space-y-1.5">
                        <label
                          htmlFor="contact-referral-code"
                          className="block text-[11px] font-bold text-slate-400"
                        >
                          Do you have a referral code? <span className="font-normal text-slate-500">(Optional)</span>
                        </label>
                        <input
                          id="contact-referral-code"
                          type="text"
                          name="referralCode"
                          placeholder="Enter referral code (e.g. MV4821)"
                          value={formData.referralCode}
                          onChange={handleInputChange}
                          className="w-full bg-slate-800/50 border-none rounded-xl p-3.5 text-xs font-bold font-mono uppercase tracking-wider focus:ring-2 focus:ring-orange-500 outline-none transition-all placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isContactSubmitting}
                        className="col-span-2 py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-xl text-xs font-extrabold uppercase tracking-[0.2em] transition-all active:scale-[0.98] mt-1 shadow-lg shadow-blue-900/50 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {isContactSubmitting ? 'Sending Message...' : 'Send Message & Submit'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>

            <section
              id="who-we-help"
              className="w-full bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-12 shadow-sm"
            >
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 mb-3">Who We Help</p>
                  <h2 className="text-3xl md:text-4xl font-extrabold text-blue-950 font-display">
                    Local Service Industries We Specialize In
                  </h2>
                </div>
                <p className="text-slate-600 font-medium max-w-xl">
                  Every website is built around how your specific industry wins local customers, generates leads, and converts traffic.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {whoWeHelpCards.map((item) => {
                  const Icon = item.icon;
                  return (
                    <article key={item.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-5 transition hover:bg-white hover:border-blue-200 hover:shadow-lg">
                      <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center mb-4">
                        <Icon size={20} />
                      </div>
                      <h3 className="text-lg font-extrabold text-blue-950 mb-2">{item.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                    </article>
                  );
                })}
              </div>
            </section>

            <section
              id="services"
              className="w-full bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-12 shadow-sm"
            >
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 mb-3">Our Services</p>
                  <h2 className="text-3xl md:text-4xl font-extrabold text-blue-950 font-display">
                    Conversion-Focused Services For Local Businesses
                  </h2>
                </div>
                <p className="text-slate-600 font-medium max-w-xl">
                  From design to SEO and automation, every service is built to help local businesses attract and convert more customers.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {serviceCards.map((service) => {
                  const Icon = service.icon;
                  return (
                    <article key={service.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-xl hover:-translate-y-1">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                        <Icon size={20} />
                      </div>
                      <h3 className="text-lg font-extrabold text-blue-950 mb-2">{service.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed mb-4">{service.description}</p>
                      <button
                        type="button"
                        onClick={scrollToContact}
                        className="inline-flex items-center gap-2 rounded-xl border border-blue-200 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.15em] text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                      >
                        Learn More
                        <ArrowRight size={14} />
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>

            <section
              id="why-choose"
              className="w-full bg-slate-900 rounded-[2.5rem] border border-slate-800 p-8 md:p-12 shadow-sm"
            >
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-400 mb-3">Why Choose Vincent Web Agency</p>
                  <h2 className="text-3xl md:text-4xl font-extrabold text-white font-display">
                    Built For Trust, Speed, And Local Lead Generation
                  </h2>
                </div>
                <p className="text-slate-300 font-medium max-w-xl">
                  We combine premium design with practical conversion strategy so your website becomes a consistent source of leads.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {whyChooseCards.map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <article key={feature.title} className="rounded-2xl border border-slate-700 bg-slate-800/70 p-5 transition hover:border-orange-400/60 hover:bg-slate-800">
                      <div className="w-10 h-10 rounded-xl bg-orange-500/15 text-orange-300 flex items-center justify-center mb-4">
                        <Icon size={20} />
                      </div>
                      <h3 className="text-base font-extrabold text-white mb-2">{feature.title}</h3>
                      <p className="text-sm text-slate-300 leading-relaxed">{feature.description}</p>
                    </article>
                  );
                })}
              </div>
            </section>

            <section
              id="home-portfolio"
              className="w-full bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-12 shadow-sm"
            >
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 mb-3">Portfolio</p>
                  <h2 className="text-3xl md:text-4xl font-extrabold text-blue-950 font-display">
                    Some Projects I did
                  </h2>
                </div>
                <Link to="/portfolio" className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.15em] text-blue-700 hover:text-blue-800">
                  View Full Portfolio
                  <ArrowRight size={16} />
                </Link>
              </div>

              <div className="grid lg:grid-cols-3 gap-6">
                {homePortfolioProjects.map((project) => (
                  <article key={project.name} className="rounded-[1.75rem] overflow-hidden border border-slate-200 bg-white shadow-sm transition hover:shadow-xl">
                    <div className="h-60 overflow-hidden">
                      <img
                        src={project.image}
                        alt={`${project.name} project preview`}
                        className="h-full w-full object-cover transition duration-500 hover:scale-105"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <div className="p-6">
                      <span className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-orange-700 mb-3">
                        {project.category}
                      </span>
                      <h3 className="text-2xl font-extrabold text-blue-950 mb-3">{project.name}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed mb-5">{project.description}</p>
                      <a
                        href={project.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center rounded-2xl bg-blue-950 px-5 py-3 text-sm font-bold uppercase tracking-[0.2em] text-white transition hover:bg-blue-900"
                      >
                        View Project
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section
              id="seo-local-services"
              className="w-full bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-12 shadow-sm"
              aria-labelledby="seo-local-heading"
            >
              <h2 id="seo-local-heading" className="text-2xl md:text-3xl font-extrabold text-blue-950 font-display mb-4">
                Web design services in {area} for growing businesses
              </h2>
              <p className="text-slate-600 font-medium leading-relaxed mb-6 max-w-3xl">
                Whether you searched for a <strong className="text-slate-800">website designer</strong>, a
                <strong className="text-slate-800"> web design agency</strong>, or
                <strong className="text-slate-800"> small business website design</strong>, we build
                <strong className="text-slate-800"> local business websites</strong> focused on calls, form fills, bookings,
                and measurable growth.
              </p>
              <div className="grid md:grid-cols-3 gap-6">
                <div>
                  <h3 className="text-lg font-extrabold text-blue-900 mb-2">What we offer</h3>
                  <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5">
                    <li>Professional website design for local service businesses</li>
                    <li>Mobile-friendly websites that convert visitors into leads</li>
                    <li>Local SEO services for city and service keywords</li>
                    <li>Booking, ordering, and lead capture systems that improve conversions</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-blue-900 mb-2">Industries we serve</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    We specialize in landscaping, construction, plumbing, salons, restaurants, auto repair, medical clinics,
                    law firms, and many other local service business categories.
                  </p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    {locations.map((entry) => (
                      <Link
                        key={entry.slug}
                        to={`/${entry.slug}`}
                        className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-blue-900 transition hover:border-blue-300 hover:bg-white"
                      >
                        {entry.city}
                      </Link>
                    ))}
                  </div>
                  <Link
                    to="/forms"
                    className="inline-flex mt-3 text-sm font-bold text-orange-600 hover:text-orange-700"
                  >
                    Start your website request →
                  </Link>
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-blue-900 mb-2">Why choose us</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Straight talk, premium execution, and a free website preview so you can validate direction before you
                    commit. Ideal if you need <strong className="text-slate-800">professional website design</strong> without
                    agency bloat.
                  </p>
                </div>
              </div>
            </section>
          </div>
          </>
        )}
        {isPortfolio && (
          <>
            <PageSeo
              title="Our Portfolio — Vincent Web Agency"
              description="Explore premium local business websites and agency portfolio examples designed to generate calls, leads, and new customers."
            />
            <header className="max-w-5xl mx-auto text-center mb-12 px-4 lg:px-0">
              <p className="text-sm font-bold uppercase tracking-[0.35em] text-orange-500 mb-4">Portfolio</p>
              <h1 className="text-4xl md:text-5xl font-extrabold text-blue-950 font-display mb-4">
                Our Portfolio
              </h1>
              <p className="mx-auto max-w-3xl text-slate-600 text-base md:text-lg leading-relaxed">
                Explore examples of websites designed to help local businesses generate more calls, leads, and customers.
              </p>
            </header>

            <section className="max-w-6xl mx-auto grid gap-4 md:grid-cols-3 mb-12 px-4 lg:px-0">
              {[
                { label: 'Websites Built', value: '120+' },
                { label: 'Industries Served', value: '12' },
                { label: 'Happy Clients', value: '99.99' },
              ].map((item) => (
                <div key={item.label} className="rounded-[2rem] bg-white border border-slate-200 p-8 shadow-sm transition hover:shadow-xl">
                  <div className="text-4xl md:text-5xl font-display font-extrabold text-blue-950 mb-2">{item.value}</div>
                  <div className="text-sm uppercase tracking-[0.25em] text-slate-400 font-bold">{item.label}</div>
                </div>
              ))}
            </section>

            <section className="max-w-6xl mx-auto mb-10 px-4 lg:px-0">
              <div className="bg-white rounded-[1.5rem] shadow-sm overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-5 items-center">
                  {/* Image - left on desktop (60%) */}
                  <div className="md:col-span-3 order-1 md:order-1">
                    <div className="w-full h-[280px] md:h-[360px] lg:h-[420px] overflow-hidden rounded-r-none rounded-t-xl md:rounded-l-xl md:rounded-r-none">
                      <img
                        src={featuredProject.image}
                        alt={`${featuredProject.name} showcase`}
                        className="w-full h-full object-cover rounded-xl"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                  </div>

                  {/* Content - right on desktop (40%) */}
                  <div className="md:col-span-2 p-6 md:p-8 order-2 md:order-2">
                    <span className="inline-flex items-center rounded-full bg-green-50 text-green-700 px-3 py-1 text-xs font-semibold mb-3">Featured Project</span>
                    <h3 className="text-2xl md:text-3xl font-extrabold text-slate-900 mb-3">{featuredProject.name}</h3>
                    <p className="text-slate-600 mb-4">A modern landscaping website designed to generate quote requests and showcase completed projects.</p>

                    <ul className="grid grid-cols-1 gap-2 text-sm text-slate-700 mb-5">
                      <li className="flex items-center gap-3"><span className="text-green-600 font-bold">✓</span> Mobile Responsive</li>
                      <li className="flex items-center gap-3"><span className="text-green-600 font-bold">✓</span> Modern Design</li>
                      <li className="flex items-center gap-3"><span className="text-green-600 font-bold">✓</span> Lead Generation Focused</li>
                      <li className="flex items-center gap-3"><span className="text-green-600 font-bold">✓</span> Fast Loading</li>
                    </ul>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <a
                        href={featuredProject.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center bg-green-700 hover:bg-green-800 text-white rounded-2xl px-5 py-3 font-bold transition-shadow shadow-sm"
                      >
                        View Website
                      </a>

                      <button
                        type="button"
                        onClick={scrollToContact}
                        className="w-full inline-flex items-center justify-center border border-slate-200 bg-white text-slate-900 rounded-2xl px-5 py-3 font-bold hover:bg-slate-50"
                      >
                        Get Similar Website
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="max-w-6xl mx-auto mb-10 px-4 lg:px-0">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
                <div className="flex flex-wrap gap-2">
                  {portfolioCategories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
                        activeCategory === category
                          ? 'bg-blue-950 text-white border-blue-950'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-950 hover:text-blue-950'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
                <div className="relative w-full md:w-[340px]">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search portfolio projects..."
                    className="w-full rounded-2xl border border-slate-200 bg-white py-4 pl-12 pr-4 text-sm font-medium text-slate-900 outline-none shadow-sm transition focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="text-sm text-slate-500">
                Showing {filteredProjects.length} project{filteredProjects.length === 1 ? '' : 's'}{activeCategory !== 'All' ? ` — ${activeCategory}` : ''}
              </div>
            </section>

            <section id="portfolio-cards" className="max-w-6xl mx-auto grid gap-6 lg:grid-cols-3 px-4 lg:px-0">
              {filteredProjects.map((project) => (
                <PortfolioCard key={project.name} project={project} />
              ))}
            </section>

            <section className="max-w-6xl mx-auto mt-16 rounded-[2rem] border border-slate-200 bg-white p-8 md:p-12 shadow-sm px-4 lg:px-0">
              <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.35em] text-orange-500 mb-4">Ready To Grow Your Business Online?</p>
                  <h2 className="text-3xl md:text-4xl font-extrabold text-blue-950 mb-4">Ready To Grow Your Business Online?</h2>
                  <p className="text-slate-600 leading-relaxed max-w-2xl">
                    Get a professional website designed to help your business attract more customers, generate more leads, and build trust online.
                  </p>
                </div>
                <div className="flex flex-col gap-4 sm:flex-row lg:justify-end">
                  <button
                    type="button"
                    onClick={scrollToContact}
                    className="rounded-2xl bg-blue-950 px-6 py-4 text-sm font-bold uppercase tracking-[0.2em] text-white shadow-xl shadow-blue-950/10 transition hover:bg-blue-900"
                  >
                    Get Free Website Preview
                  </button>
                  <Link
                    to="/forms"
                    className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-bold uppercase tracking-[0.2em] text-blue-950 shadow-sm transition hover:border-blue-950 hover:text-blue-950"
                  >
                    Contact Us
                  </Link>
                </div>
              </div>
            </section>
          </>
        )}
        {isLocationPage && locationPage && (
          <>
            <PageSeo
              title={locationPage.seoTitle}
              description={locationPage.seoDescription}
              keywords={locationPage.keywords}
            />
            <section className="max-w-6xl mx-auto grid gap-6 lg:grid-cols-[1.2fr_0.8fr] px-4 lg:px-0 mb-10">
              <div className="rounded-[2.5rem] bg-blue-950 p-8 md:p-12 text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 h-64 w-64 rounded-full bg-blue-800/40 blur-3xl" />
                <p className="relative z-10 text-xs font-black uppercase tracking-[0.3em] text-orange-400 mb-5">
                  {locationPage.city}, {locationPage.region} local SEO
                </p>
                <h1 className="relative z-10 text-4xl md:text-5xl font-extrabold font-display leading-tight mb-6">
                  {locationPage.heroTitle}
                </h1>
                <p className="relative z-10 text-lg text-blue-100 leading-relaxed max-w-2xl mb-8">
                  {locationPage.heroIntro}
                </p>
                <div className="relative z-10 flex flex-col sm:flex-row gap-4">
                  <Link
                    to="/forms"
                    className="inline-flex items-center justify-center rounded-2xl bg-orange-500 px-6 py-4 text-sm font-bold uppercase tracking-[0.2em] text-white shadow-xl shadow-orange-950/20 transition hover:bg-orange-600"
                  >
                    Request Your Website
                  </Link>
                  <button
                    type="button"
                    onClick={scrollToContact}
                    className="inline-flex items-center justify-center rounded-2xl border border-white/20 px-6 py-4 text-sm font-bold uppercase tracking-[0.2em] text-white transition hover:bg-white/10"
                  >
                    Talk About SEO
                  </button>
                </div>
              </div>

              <div className="rounded-[2.5rem] border border-slate-200 bg-white p-8 md:p-10 shadow-sm">
                <p className="text-xs font-black uppercase tracking-[0.25em] text-slate-400 mb-4">Keyword targets</p>
                <div className="flex flex-wrap gap-3 mb-8">
                  {locationPage.serviceKeywords.map((term) => (
                    <span
                      key={term}
                      className="rounded-full bg-orange-50 px-4 py-2 text-xs font-bold uppercase tracking-wide text-orange-700"
                    >
                      {locationPage.city} {term}
                    </span>
                  ))}
                </div>
                <p className="text-sm font-bold uppercase tracking-[0.25em] text-slate-400 mb-4">What we solve</p>
                <div className="space-y-4">
                  {locationPage.painPoints.map((point) => (
                    <FeatureItem key={point} text={point} />
                  ))}
                </div>
              </div>
            </section>

            <section className="max-w-6xl mx-auto px-4 lg:px-0 mb-10">
              <div className="rounded-[2.5rem] border border-slate-200 bg-white p-8 md:p-12 shadow-sm">
                <div className="max-w-3xl mb-8">
                  <p className="text-xs font-black uppercase tracking-[0.3em] text-blue-600 mb-4">City + service coverage</p>
                  <h2 className="text-3xl md:text-4xl font-extrabold text-blue-950 font-display mb-4">
                    Service pages built for {locationPage.city} search intent
                  </h2>
                  <p className="text-slate-600 leading-relaxed text-lg">
                    We build city-focused pages that combine {locationPage.city} search terms with high-value services like plumber,
                    construction, salon, barbershop, restaurant, and other local business categories. That helps your site target
                    the phrases people actually use when they need a nearby provider.
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  {locationPage.industries.map((industry) => (
                    <Link
                      key={industry.slug}
                      to={`/${industry.slug}`}
                      className="block rounded-[2rem] border border-slate-200 bg-slate-50 p-6 transition hover:border-blue-200 hover:bg-white hover:shadow-lg"
                    >
                      <p className="text-[11px] font-black uppercase tracking-[0.25em] text-orange-500 mb-3">
                        {locationPage.city} {industry.label}
                      </p>
                      <h3 className="text-2xl font-extrabold text-blue-950 font-display mb-3">{industry.label}</h3>
                      <p className="text-slate-600 leading-relaxed">{industry.description}</p>
                      <span className="inline-flex mt-5 text-sm font-bold text-blue-700 hover:text-blue-800">
                        View industry page →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            <section className="max-w-6xl mx-auto px-4 lg:px-0 mb-12">
              <div className="rounded-[2.5rem] border border-slate-200 bg-gradient-to-br from-orange-50 via-white to-blue-50 p-8 md:p-12 shadow-sm">
                <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 mb-4">NJ locations</p>
                    <h2 className="text-3xl md:text-4xl font-extrabold text-blue-950 font-display mb-4">
                      More New Jersey city landing pages
                    </h2>
                    <p className="text-slate-600 text-lg leading-relaxed mb-6">
                      These pages strengthen local relevance across New Jersey and create more paths for businesses searching for web design,
                      SEO, and lead generation support in their city.
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {locations.map((entry) => (
                        <Link
                          key={entry.slug}
                          to={`/${entry.slug}`}
                          className={`rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wide transition ${entry.slug === locationPage.slug ? 'bg-blue-950 text-white' : 'bg-white text-blue-900 border border-slate-200 hover:border-blue-300'}`}
                        >
                          {entry.city}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-[2rem] bg-white p-6 md:p-8 border border-slate-200">
                    <p className="text-sm font-bold uppercase tracking-[0.25em] text-slate-400 mb-4">Best-fit industries</p>
                    <ul className="space-y-3 text-slate-700">
                      {locationPage.serviceKeywords.map((term) => (
                        <li key={term} className="flex items-center gap-3 text-sm font-medium">
                          <CheckCircle size={16} className="text-orange-500" />
                          {locationPage.city} {term} website design and SEO
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
        {showIntake && (
          <>
            {isFormsPage && (
              <PageSeo
                title="Get a Business Website – Request Forms"
                description="Request a quote for a professional business website with booking tools, lead generation forms, and modern design. Vincent Web Agency helps local businesses get more calls from Google."
                keywords="get business website, request website quote, lead generation websites, booking system website, local business website developer"
              />
            )}
            {slugValid && categoryPage ? (
              <PageSeo
                title={categoryPage.seoTitle}
                description={categoryPage.seoDescription}
              />
            ) : null}
            {isFormsPage && (
              <header className="max-w-3xl mx-auto text-center mb-10">
                <h1 className="text-3xl md:text-4xl font-extrabold text-blue-950 font-display mb-4">
                  Get a Business Website – Request Forms
                </h1>
                <p className="text-slate-600 font-medium leading-relaxed text-lg">
                  Request a professional website for your business including booking systems, lead generation forms, and
                  modern design tailored to your industry. Tell us about your goals—we reply within one business day.
                </p>
                <p className="mt-4 text-sm text-slate-500">
                  Looking for <Link to="/plumbers" className="text-blue-700 font-bold hover:underline">plumber website design</Link>,{' '}
                  <Link to="/barbers" className="text-blue-700 font-bold hover:underline">salon website design</Link>, or a{' '}
                  <Link to="/restaurants" className="text-blue-700 font-bold hover:underline">restaurant website design</Link>? Pick your category below.
                </p>
              </header>
            )}
            {slugValid && categoryPage ? (
              <header className="max-w-3xl mx-auto mb-10">
                <p className="text-xs font-bold text-orange-500 uppercase tracking-widest mb-2">
                  {area} · Local business website design
                </p>
                <h1 className="text-3xl md:text-4xl font-extrabold text-blue-950 font-display mb-4">
                  {categoryPage.pageH1}
                </h1>
                <p className="text-slate-600 font-medium leading-relaxed">{categoryPage.pageIntro}</p>
                <Link to="/forms" className="inline-flex mt-4 text-sm font-bold text-blue-700 hover:underline">
                  ← All industries and request hub
                </Link>
              </header>
            ) : null}
            <IntakeFormView categories={categories} selectedCategory={intakeCategory} />
          </>
        )}
        {isTrackProject && <TrackProjectPage />}
        {isReferralProgram && <ReferralProgramPage />}
        {isReferralDashboard && <MemberReferralDashboardPage />}
        {(isAdminReferrals || isAdminProjects || isAdminForms) && (
          <AdminReferralDashboard
            initialSection={
              isAdminProjects ? 'projects' : isAdminForms ? 'forms' : 'referrals'
            }
          />
        )}
      </main>

      {/* PRICING + ABOUT (home only) */}
      {onHome && (
      <>
      <section id="pricing" className="px-4 lg:px-6 mb-4 lg:mb-6">
        <div className="bg-blue-50 rounded-[2.5rem] border border-blue-100 p-8 md:p-12 lg:p-16 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-64 h-64 bg-blue-100 rounded-full -ml-32 -mt-32 blur-3xl opacity-50 pointer-events-none"></div>

          <div className="relative z-10 max-w-5xl mx-auto">
            <div className="text-center max-w-3xl mx-auto">
              <span className="text-blue-600 font-extrabold tracking-[0.2em] uppercase text-[10px] mb-4 block">
                Fair &amp; Transparent
              </span>
              <h2 className="text-3xl md:text-5xl font-extrabold text-blue-950 font-display leading-tight">
                Pricing Built Around <span className="text-orange-500">Your Needs</span>
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch">
              {/* Option 1: Landing Page / Showcase Website */}
              <div className="bg-white rounded-3xl border border-blue-100 p-8 md:p-10 shadow-sm flex flex-col justify-between transition-all hover:shadow-lg">
                <div>
                  <h3 className="text-xl md:text-2xl font-display font-extrabold text-blue-950">
                    Landing Page / Showcase Website
                  </h3>

                  <div className="mt-6 pb-6 border-b border-slate-100">
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-400 block mb-1">
                      Starting at
                    </span>
                    <div className="text-4xl md:text-5xl font-display font-extrabold text-blue-950 tabular-nums">
                      $300
                    </div>
                  </div>

                  <p className="mt-6 text-slate-600 text-base leading-relaxed">
                    Perfect for businesses looking to establish a professional online presence.
                    Showcase your business, highlight your services, introduce your company, and
                    make it easy for potential customers to contact you.
                  </p>
                </div>

                <div className="mt-8 pt-2">
                  <button
                    type="button"
                    onClick={scrollToContact}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 bg-blue-950 hover:bg-blue-900 text-white font-extrabold rounded-2xl shadow-lg shadow-blue-950/15 transition-all active:scale-[0.98] uppercase tracking-widest text-xs md:text-sm cursor-pointer"
                  >
                    Get a Free Quote
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>

              {/* Option 2: Business Website */}
              <div className="bg-blue-950 text-white rounded-3xl border border-blue-900 p-8 md:p-10 shadow-xl shadow-blue-950/15 flex flex-col justify-between transition-all hover:shadow-2xl">
                <div>
                  <h3 className="text-xl md:text-2xl font-display font-extrabold text-white">
                    Business Website
                  </h3>

                  <div className="mt-6 pb-6 border-b border-white/15">
                    <span className="text-xs font-bold uppercase tracking-widest text-orange-300 block mb-1">
                      Starting at
                    </span>
                    <div className="text-4xl md:text-5xl font-display font-extrabold text-orange-400 tabular-nums">
                      $500
                    </div>
                  </div>

                  <p className="mt-6 text-blue-100 text-base leading-relaxed">
                    Designed for businesses that need more than a basic online presence. Includes
                    additional functionality such as contact forms, appointment booking, online
                    reservations, service request forms, and other custom features.
                  </p>
                </div>

                <div className="mt-8 pt-2">
                  <button
                    type="button"
                    onClick={scrollToContact}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 bg-orange-500 hover:bg-orange-600 text-white font-extrabold rounded-2xl shadow-lg shadow-orange-950/20 transition-all active:scale-[0.98] uppercase tracking-widest text-xs md:text-sm cursor-pointer"
                  >
                    Get a Free Quote
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-8 max-w-2xl mx-auto text-center text-sm md:text-base text-slate-600 font-medium leading-relaxed">
              Final pricing depends on the website&apos;s complexity, number of pages, and required
              features. Contact us for a personalized quote.
            </p>
          </div>
        </div>
      </section>

      {/* ABOUT SECTION - Full Width Block */}
      <section id="about" className="px-4 lg:px-6 mb-4 lg:mb-6">
        <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-12 lg:p-16 flex flex-col lg:flex-row items-center gap-12 overflow-hidden relative shadow-sm">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-50 rounded-full -mr-32 -mt-32 blur-[100px]"></div>
          
          <div className="lg:w-1/2 relative z-10">
            <span className="text-orange-500 font-extrabold tracking-[0.2em] uppercase text-[10px] mb-4 block">Proven Results</span>
            <h2 className="text-3xl md:text-5xl font-extrabold text-blue-950 font-display mb-8 leading-tight">
              A Partner Dedicated To Your <span className="text-blue-600">Local Growth</span>
            </h2>
            <div className="space-y-6 text-slate-500 font-bold text-base md:text-lg leading-relaxed">
              <p>
                Vincent Web Agency helps local businesses grow online through modern websites and landing pages designed to generate calls and leads.
              </p>
              <p>
                We focus on simple, effective designs that help businesses look professional and attract more customers. We believe your website should be your hardest working employee.
              </p>
              <p>
                We work remotely and provide fast, straightforward service for businesses across different industries. No jargon, just direct results.
              </p>
            </div>
          </div>
          
          <div className="lg:w-1/2 grid grid-cols-2 gap-4 relative z-10">
            {[
              { val: '24/7', label: 'Lead Generation' },
              { val: '100%', label: 'Mobile Optimized' },
              { val: 'Fast', label: 'Direct Delivery' },
              { val: 'No', label: 'Long Contracts' }
            ].map((stat) => (
              <div key={stat.label} className="bg-slate-50 rounded-3xl p-8 border border-slate-100 flex flex-col items-center text-center group hover:bg-white hover:shadow-xl transition-all hover:-translate-y-1">
                <div className="text-3xl md:text-4xl font-extrabold text-blue-950 mb-2 group-hover:text-orange-500 transition-colors font-display">{stat.val}</div>
                <div className="text-[10px] md:text-xs font-extrabold text-slate-400 uppercase tracking-widest">{stat.label}</div>
              </div>
            ))}
          </div>
          {mapsUrl ? (
            <div className="w-full mt-10 rounded-2xl overflow-hidden border border-slate-100 shadow-sm">
              <h3 className="sr-only">Service area</h3>
              <iframe
                title={`Google Map — ${SITE_NAME} service area`}
                src={mapsUrl}
                className="w-full h-64 md:h-80"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          ) : null}
        </div>
      </section>
      </>
      )}

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 px-8 py-8 flex flex-col gap-6 shrink-0 mt-8">
        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-[10px] font-extrabold uppercase tracking-widest text-slate-500">
          <Link to="/" className="hover:text-blue-600">Home</Link>
          <Link to="/#services" className="hover:text-blue-600">Services</Link>
          <Link to="/#pricing" className="hover:text-blue-600">Pricing</Link>
          <Link to="/#about" className="hover:text-blue-600">About</Link>
          <Link to="/#contact" className="hover:text-blue-600">Contact</Link>
          <Link to="/forms" className="hover:text-orange-600">Request a quote</Link>
          <Link to="/plumbers" className="hover:text-blue-600">Plumbers</Link>
          <Link to="/barbers" className="hover:text-blue-600">Salons &amp; barbers</Link>
          <Link to="/restaurants" className="hover:text-blue-600">Restaurants</Link>
          <Link to="/portfolio" className="hover:text-blue-600">Portfolio</Link>
          <Link to="/track-project" className="hover:text-orange-600">Track My Project</Link>
          <Link to="/referral-program" className="hover:text-orange-600">Referral Program</Link>
        </nav>
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center gap-3">
          <img 
            src={vincentLogo}
            alt="Vincent Web Agency — web design for local businesses"
            className="h-7 w-auto max-w-[140px] object-contain object-left shrink-0 opacity-90"
            loading="lazy"
            decoding="async"
            width={180}
            height={36}
            referrerPolicy="no-referrer"
          />
          <span className="text-xs font-extrabold text-blue-950 uppercase tracking-widest">Vincent Web Agency</span>
        </div>
        
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">
          &copy; {new Date().getFullYear()} Vincent Web Agency. Designed for results.
        </p>
        
        <div className="flex gap-3">
          <a 
            href="https://www.facebook.com/vincentwebagency" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-all"
            title="Facebook"
          >
            <Facebook size={14} />
          </a>
          <a 
            href="https://www.instagram.com/vincentwebagency/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-all"
            title="Instagram"
          >
            <Instagram size={14} />
          </a>
        </div>
        </div>
      </footer>

      {/* FLOATING ACTION BUTTON */}
      <div className="fixed bottom-8 right-8 z-50 flex items-center gap-3">
        <a 
          href="tel:8623354700"
          className="hidden sm:block bg-white px-5 py-2.5 rounded-full shadow-2xl border border-slate-100 text-[10px] font-extrabold text-blue-900 uppercase tracking-widest hover:text-orange-500 transition-colors"
        >
          Call Now
        </a>
        <a 
          href="tel:8623354700"
          className="w-14 h-14 bg-orange-500 text-white rounded-full shadow-[0_0_50px_rgba(249,115,22,0.4)] flex items-center justify-center hover:scale-110 active:scale-90 transition-transform group"
        >
          <Phone size={24} className="group-hover:rotate-12 transition-transform" />
          <span className="absolute inset-0 rounded-full border-4 border-orange-500 animate-ping opacity-20"></span>
        </a>
      </div>
    </div>
  );
}
