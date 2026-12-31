import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Loader2,
  Send,
} from 'lucide-react';
import type { CategoryDef } from '../data/categories';
import { submitWebsiteForm } from '../services/formSubmissionService';
import type { FormAnswerItem } from '../types/formSubmission';

export type IntakeFormViewProps = {
  categories: CategoryDef[];
  selectedCategory: string | null;
};

type QuestionType = 'text' | 'textarea' | 'select' | 'radio' | 'checkboxes';

interface CategoryQuestion {
  id: string;
  label: string;
  type: QuestionType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  colSpan?: 'full' | 'half';
  helper?: string;
}

const STYLE_OPTIONS = [
  'Modern & Clean',
  'Bold & High-Converting',
  'Luxury & Elegant',
  'Minimalist',
  'Warm & Local-Friendly',
  'Not sure — recommend the best style',
];

const TIMELINE_OPTIONS = [
  'As soon as possible',
  'Within 1 week',
  'Within 2 weeks',
  'Within 1 month',
  'Flexible',
];

const BUDGET_OPTIONS = [
  'Starting at $300 — Landing Page / Showcase Website',
  '$500 – $800 — Business Website',
  '$800 – $1,500 — Website + Booking / Custom Features',
  '$1,500+ — Full Custom Project',
  "I'd like to discuss it",
];

const CATEGORY_QUESTIONS: Record<string, CategoryQuestion[]> = {
  plumbers: [
    {
      id: 'plumbingServices',
      label: 'Core Plumbing Services Offered',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'Emergency Plumbing Repairs',
        'Drain Cleaning & Unclogging',
        'Water Heater Repair / Install',
        'Leak Detection & Pipe Repair',
        'Sewer Line Repair',
        'Boiler & Hydronic Heating',
        'Kitchen & Bathroom Remodels',
        'Commercial Plumbing',
      ],
    },
    {
      id: 'customerType',
      label: 'Who Do You Serve?',
      type: 'select',
      required: true,
      options: ['Residential Only', 'Commercial Only', 'Both Residential & Commercial'],
    },
    {
      id: 'emergency247',
      label: 'Do You Offer 24/7 Emergency Service?',
      type: 'radio',
      required: true,
      options: ['Yes — 24/7 Emergency', 'Same-Day Only', 'Standard Business Hours'],
    },
    {
      id: 'licenseDetails',
      label: 'License, Insurance & Years in Business',
      type: 'text',
      placeholder: 'e.g. NJ Licensed Master Plumber, Insured, 10+ years experience',
    },
    {
      id: 'leadPreference',
      label: 'How Should Customers Contact / Book You?',
      type: 'select',
      options: [
        'Click-to-Call + Free Estimate Form',
        'Online Job Booking / Scheduling',
        'Phone Calls & SMS Only',
        'Not sure — recommend the best setup',
      ],
    },
    {
      id: 'financingWarranty',
      label: 'Financing, Specials, or Service Guarantees (Optional)',
      type: 'text',
      colSpan: 'full',
      placeholder: 'e.g. Free estimates, 1-year workmanship warranty, $50 off first repair',
    },
  ],

  barbers: [
    {
      id: 'barberServices',
      label: 'Services & Pricing List',
      type: 'textarea',
      required: true,
      colSpan: 'full',
      placeholder:
        'List your services and prices if available (e.g. Haircut $35, Skin Fade $40, Beard Trim $20, Kids Cut $25, Hot Towel Shave $30)',
    },
    {
      id: 'bookingSystem',
      label: 'Current Booking System',
      type: 'select',
      required: true,
      options: [
        'Booksy',
        'Squire',
        'Vagaro',
        'Square Appointments',
        'Fresha',
        'Acuity / Calendly',
        'Walk-ins Only',
        'I need a new online booking system',
      ],
    },
    {
      id: 'bookingUrl',
      label: 'Existing Booking Page URL (Optional)',
      type: 'text',
      placeholder: 'https://booksy.com/... or https://getsquire.com/...',
    },
    {
      id: 'teamAndHours',
      label: 'Number of Barbers & Shop Hours',
      type: 'text',
      placeholder: 'e.g. 5 barbers · Tue–Sat 9am–7pm, Sun 10am–4pm',
    },
    {
      id: 'barberFeatures',
      label: 'Extra Features You Want',
      type: 'checkboxes',
      colSpan: 'full',
      options: [
        'Individual Barber Profiles',
        'Haircut Photo Gallery / Instagram Feed',
        'Walk-In Waitlist Info',
        'Google Reviews Showcase',
        'Gift Cards / Merch Section',
      ],
    },
  ],

  restaurants: [
    {
      id: 'cuisineStyle',
      label: 'Cuisine Type & Dining Style',
      type: 'text',
      required: true,
      placeholder: 'e.g. Haitian / Caribbean, Italian Bistro, Diner, Bakery & Cafe, Fast Casual',
    },
    {
      id: 'diningOptions',
      label: 'Dining, Ordering & Delivery Options',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'Dine-In',
        'Takeout / Pickup',
        'Direct Online Ordering',
        'Uber Eats / DoorDash / Grubhub',
        'Catering Services',
        'Private Events / Banquet Room',
      ],
    },
    {
      id: 'reservationsSetup',
      label: 'Table Reservations',
      type: 'select',
      required: true,
      options: [
        'Yes — Website Reservation Form',
        'Yes — OpenTable / Resy / Yelp Link',
        'Phone Reservations Only',
        'No Reservations (Walk-In Only)',
      ],
    },
    {
      id: 'hoursAndLocations',
      label: 'Hours of Operation & Number of Locations',
      type: 'text',
      placeholder: 'e.g. 1 location · Mon–Sun 11am–10pm',
    },
    {
      id: 'menuInfo',
      label: 'Menu Link or Sample Menu Categories',
      type: 'textarea',
      colSpan: 'full',
      placeholder:
        'Paste a link to your current menu (Google Drive, PDF, Instagram) or list your main categories/signature dishes',
    },
  ],

  'auto-repair': [
    {
      id: 'autoServices',
      label: 'Auto Repair Services Offered',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'Engine Diagnostics & Check Engine Light',
        'Brakes & Suspension',
        'Oil Change & Scheduled Maintenance',
        'Transmission & Engine Repair',
        'Tires, Alignment & Wheel Balancing',
        'AC & Heating Repair',
        'Auto Body / Collision',
        'State Inspection & Emissions',
      ],
    },
    {
      id: 'vehiclesServiced',
      label: 'Vehicles You Service',
      type: 'select',
      required: true,
      options: [
        'All Makes & Models',
        'Domestic & Asian Imports',
        'European & Luxury Specialists',
        'Diesel / Trucks / Commercial Fleet',
      ],
    },
    {
      id: 'towingAvailable',
      label: 'Do You Offer Towing or Roadside Assistance?',
      type: 'radio',
      required: true,
      options: ['Yes — In-House Towing', 'Yes — Partner Towing', 'No'],
    },
    {
      id: 'certificationsWarranty',
      label: 'Certifications & Repair Warranties',
      type: 'text',
      placeholder: 'e.g. ASE Certified Mechanics, 12-Month / 12,000-Mile Warranty',
    },
    {
      id: 'appointmentPreference',
      label: 'Appointment & Estimate Preference',
      type: 'select',
      options: [
        'Request Appointment Form + Click-to-Call',
        'Online Scheduling Calendar',
        'Phone Calls Only',
      ],
    },
  ],

  construction: [
    {
      id: 'constructionSpecialties',
      label: 'Construction Specialties',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'General Contracting',
        'Kitchen & Bathroom Remodeling',
        'Home Additions & New Builds',
        'Roofing, Siding & Windows',
        'Decks, Patios & Concrete',
        'Flooring, Drywall & Painting',
        'Commercial Build-Outs',
      ],
    },
    {
      id: 'projectSegment',
      label: 'Project Types',
      type: 'select',
      required: true,
      options: ['Residential Only', 'Commercial Only', 'Both Residential & Commercial'],
    },
    {
      id: 'estimateProcess',
      label: 'How Do You Handle Estimates?',
      type: 'select',
      required: true,
      options: [
        'Free On-Site Estimates',
        'Free Phone / Virtual Estimates',
        'Paid Design Consultations',
      ],
    },
    {
      id: 'credentials',
      label: 'License, Bonding, Insurance & Financing',
      type: 'text',
      placeholder: 'e.g. Licensed & Insured HIC #, Financing available',
    },
    {
      id: 'recentProjects',
      label: 'Recent Projects to Showcase (Optional)',
      type: 'textarea',
      colSpan: 'full',
      placeholder: 'Briefly describe 2–3 completed builds or remodels you want highlighted in your gallery',
    },
  ],

  hvac: [
    {
      id: 'hvacServices',
      label: 'HVAC Services Offered',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'AC Repair & Installation',
        'Furnace & Heating Repair',
        'Boiler Installation & Service',
        'Ductless Mini-Splits & Heat Pumps',
        'Air Duct Cleaning & Indoor Air Quality',
        'Seasonal Tune-Ups & Maintenance Plans',
        'Commercial HVAC / Refrigeration',
      ],
    },
    {
      id: 'hvacEmergency',
      label: 'Do You Offer 24/7 Emergency HVAC Service?',
      type: 'radio',
      required: true,
      options: ['Yes — 24/7 Emergency', 'Same-Day Service', 'Standard Hours'],
    },
    {
      id: 'hvacBrands',
      label: 'Brands You Service or Install',
      type: 'text',
      placeholder: 'e.g. Carrier, Trane, Lennox, Rheem, Mitsubishi, All Major Brands',
    },
    {
      id: 'hvacFinancing',
      label: 'Financing & Maintenance Memberships',
      type: 'select',
      options: [
        'Yes — Financing & Maintenance Plans',
        'Financing Only',
        'Maintenance Plans Only',
        'Neither right now',
      ],
    },
    {
      id: 'hvacLeadType',
      label: 'Primary Website Lead Goal',
      type: 'select',
      options: [
        'Free System Replacement Estimates + Service Calls',
        'Urgent Repair Calls & Booking Form',
        'Commercial Service Contracts',
      ],
    },
  ],

  'landing-pages': [
    {
      id: 'campaignGoal',
      label: 'Primary Conversion Goal',
      type: 'select',
      required: true,
      options: [
        'Capture Quote / Lead Form Submissions',
        'Book Sales / Discovery Calls',
        'Drive Direct Phone Calls',
        'Sell a Product or Service Package',
        'Event / Webinar Registration',
        'Build an Email / Waitlist',
      ],
    },
    {
      id: 'trafficSources',
      label: 'Where Will Traffic Come From?',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'Google Search Ads',
        'Facebook & Instagram Ads',
        'TikTok / YouTube Ads',
        'Organic Social Media / Bio Link',
        'Email / SMS Campaigns',
        'Flyers / Postcards / QR Code',
      ],
    },
    {
      id: 'mainOffer',
      label: 'Main Offer or Call-to-Action',
      type: 'text',
      required: true,
      colSpan: 'full',
      placeholder: 'e.g. Free 15-Minute Consultation, 20% Off First Service, Instant Quote',
    },
    {
      id: 'targetAudience',
      label: 'Who Is Your Target Audience?',
      type: 'text',
      required: true,
      placeholder: 'e.g. Homeowners in Northern NJ, busy professionals, local business owners',
    },
    {
      id: 'integrations',
      label: 'Tracking & Tool Integrations Needed (Optional)',
      type: 'text',
      placeholder: 'e.g. Meta Pixel, Google Analytics, Calendly, Stripe, CRM',
    },
  ],

  landscaping: [
    {
      id: 'landscapingServices',
      label: 'Landscaping Services Offered',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'Weekly Lawn Mowing & Maintenance',
        'Hardscaping, Patios & Walkways',
        'Landscape Design & Planting',
        'Mulching, Edging & Sod',
        'Tree & Shrub Trimming',
        'Irrigation & Drainage',
        'Outdoor Lighting',
      ],
    },
    {
      id: 'seasonalServices',
      label: 'Seasonal & Winter Services',
      type: 'checkboxes',
      colSpan: 'full',
      options: [
        'Spring Cleanup',
        'Fall Leaf Removal',
        'Snow Plowing & Salting',
        'Holiday Lighting',
      ],
    },
    {
      id: 'landscapingClients',
      label: 'Client Types',
      type: 'select',
      required: true,
      options: ['Residential Homes', 'Commercial Properties & HOAs', 'Both Residential & Commercial'],
    },
    {
      id: 'recurringPlans',
      label: 'Do You Offer Recurring Maintenance Plans?',
      type: 'radio',
      options: ['Yes', 'No', 'One-Time Projects & Recurring'],
    },
  ],

  'nail-salons': [
    {
      id: 'nailServices',
      label: 'Services & Specialties Offered',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'Gel Manicure & Pedicure',
        'Acrylic Full Sets & Refills',
        'Dip Powder (SNS)',
        'Builder Gel / BIAB / Gel-X',
        'Custom Nail Art',
        'Waxing & Threading',
        'Lashes & Brows',
      ],
    },
    {
      id: 'nailBookingPlatform',
      label: 'Online Booking Platform',
      type: 'select',
      required: true,
      options: [
        'Vagaro',
        'GlossGenius',
        'Fresha',
        'Square Appointments',
        'Booksy',
        'Phone / Walk-in Only',
        'I need a new booking system',
      ],
    },
    {
      id: 'nailBookingUrl',
      label: 'Existing Booking Link (Optional)',
      type: 'text',
      placeholder: 'https://...',
    },
    {
      id: 'nailExtras',
      label: 'Additional Website Features',
      type: 'checkboxes',
      colSpan: 'full',
      options: [
        'Full Service & Price Menu',
        'Instagram / Nail Art Lookbook Gallery',
        'Gift Cards',
        'Bridal / Group Party Booking Inquiry',
        'Salon Policies & Deposit Info',
      ],
    },
    {
      id: 'nailPricingNotes',
      label: 'Pricing & Package Details (Optional)',
      type: 'textarea',
      colSpan: 'full',
      placeholder: 'Paste your service menu or link to your current price sheet',
    },
  ],

  cleaners: [
    {
      id: 'cleaningServices',
      label: 'Cleaning Services Offered',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'Standard Residential Cleaning',
        'Deep Cleaning',
        'Move-In / Move-Out Cleaning',
        'Office & Commercial Cleaning',
        'Post-Construction Cleaning',
        'Airbnb / Short-Term Rental Turnovers',
        'Carpet & Window Cleaning',
      ],
    },
    {
      id: 'cleaningFrequencies',
      label: 'Recurring Service Plans',
      type: 'checkboxes',
      colSpan: 'full',
      options: ['One-Time', 'Weekly', 'Bi-Weekly', 'Monthly'],
    },
    {
      id: 'cleaningPricingStyle',
      label: 'How Do You Quote Jobs?',
      type: 'select',
      required: true,
      options: [
        'Quote Form Based on Home Size (Bedrooms/Bathrooms)',
        'Custom Quote After Phone / Walkthrough',
        'Flat-Rate Packages Shown on Website',
      ],
    },
    {
      id: 'cleaningTrustSignals',
      label: 'Trust Highlights to Display on Site',
      type: 'checkboxes',
      colSpan: 'full',
      options: [
        'Insured & Bonded',
        'Background-Checked Team',
        'Eco-Friendly / Pet-Safe Products',
        '100% Satisfaction Guarantee',
        'We Bring All Supplies & Equipment',
      ],
    },
  ],

  other: [
    {
      id: 'customBusinessType',
      label: 'What Type of Business Do You Own?',
      type: 'text',
      required: true,
      colSpan: 'full',
      placeholder: 'e.g. Dental clinic, law firm, moving company, gym, photography studio, retail store',
    },
    {
      id: 'websiteGoals',
      label: 'What Do You Want Your Website to Achieve?',
      type: 'checkboxes',
      required: true,
      colSpan: 'full',
      options: [
        'Get more local customers from Google',
        'Receive quote / consultation requests',
        'Accept online bookings / appointments',
        'Showcase portfolio & past work',
        'Sell products or packages online',
        'Build professional credibility',
      ],
    },
    {
      id: 'servicesProducts',
      label: 'Services or Products You Offer',
      type: 'textarea',
      required: true,
      colSpan: 'full',
      placeholder: 'List the core services or products you want highlighted on your website',
    },
    {
      id: 'pagesNeeded',
      label: 'Pages You Would Like',
      type: 'checkboxes',
      colSpan: 'full',
      options: [
        'Home',
        'About Us',
        'Services',
        'Portfolio / Gallery',
        'Pricing',
        'Reviews / Testimonials',
        'FAQ',
        'Contact / Quote Form',
        'Online Booking',
        'Shop / Payments',
      ],
    },
  ],
};

interface CommonFormState {
  fullName: string;
  businessName: string;
  phone: string;
  email: string;
  serviceArea: string;
  businessAddress: string;
  existingWebsite: string;
  socialMedia: string;
  businessDescription: string;
  hasAssets: string;
  brandColors: string;
  preferredStyle: string;
  timeline: string;
  budget: string;
  additionalNotes: string;
  referralCode: string;
  website_hp: string;
}

const INITIAL_COMMON_STATE: CommonFormState = {
  fullName: '',
  businessName: '',
  phone: '',
  email: '',
  serviceArea: '',
  businessAddress: '',
  existingWebsite: '',
  socialMedia: '',
  businessDescription: '',
  hasAssets: '',
  brandColors: '',
  preferredStyle: '',
  timeline: '',
  budget: '',
  additionalNotes: '',
  referralCode: '',
  website_hp: '',
};

export default function IntakeFormView({ categories, selectedCategory }: IntakeFormViewProps) {
  const navigate = useNavigate();

  const [common, setCommon] = useState<CommonFormState>(INITIAL_COMMON_STATE);
  const [specificAnswers, setSpecificAnswers] = useState<Record<string, string | string[]>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCategoryDef = selectedCategory
    ? categories.find((c) => c.slug === selectedCategory)
    : undefined;
  const activeQuestions: CategoryQuestion[] = selectedCategory
    ? CATEGORY_QUESTIONS[selectedCategory] || CATEGORY_QUESTIONS.other
    : [];

  // Reset category-specific answers & banners when switching categories
  useEffect(() => {
    setSpecificAnswers({});
    setErrorMsg(null);
    setIsSubmitted(false);
  }, [selectedCategory]);

  const updateCommon = (field: keyof CommonFormState, value: string) => {
    setCommon((prev) => ({ ...prev, [field]: value }));
  };

  const updateSpecificText = (id: string, value: string) => {
    setSpecificAnswers((prev) => ({ ...prev, [id]: value }));
  };

  const toggleSpecificCheckbox = (id: string, option: string, checked: boolean) => {
    setSpecificAnswers((prev) => {
      const current = Array.isArray(prev[id]) ? (prev[id] as string[]) : [];
      const next = checked
        ? Array.from(new Set([...current, option]))
        : current.filter((item) => item !== option);
      return { ...prev, [id]: next };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedCategory || !activeCategoryDef) {
      setErrorMsg('Please select a business category first.');
      return;
    }

    // Validate required multi-select checkboxes and radios
    for (const q of activeQuestions) {
      if (!q.required) continue;
      const val = specificAnswers[q.id];
      if (q.type === 'checkboxes') {
        if (!Array.isArray(val) || val.length === 0) {
          setErrorMsg(`Please select at least one option for "${q.label}".`);
          return;
        }
      } else if (typeof val !== 'string' || val.trim().length === 0) {
        setErrorMsg(`Please complete "${q.label}".`);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const structuredAnswers: FormAnswerItem[] = [];

      if (common.businessAddress.trim()) {
        structuredAnswers.push({ label: 'Business Address', value: common.businessAddress.trim() });
      }
      if (common.existingWebsite.trim()) {
        structuredAnswers.push({
          label: 'Current Website',
          value: common.existingWebsite.trim(),
        });
      }
      if (common.socialMedia.trim()) {
        structuredAnswers.push({
          label: 'Social Media Links',
          value: common.socialMedia.trim(),
        });
      }
      if (common.businessDescription.trim()) {
        structuredAnswers.push({
          label: 'Business Description',
          value: common.businessDescription.trim(),
        });
      }

      // Append all tailored industry-specific answers in order
      for (const q of activeQuestions) {
        const raw = specificAnswers[q.id];
        if (Array.isArray(raw) && raw.length > 0) {
          structuredAnswers.push({ label: q.label, value: raw.join(', ') });
        } else if (typeof raw === 'string' && raw.trim()) {
          structuredAnswers.push({ label: q.label, value: raw.trim() });
        }
      }

      if (common.hasAssets.trim()) {
        structuredAnswers.push({
          label: 'Logo & Photos Ready',
          value: common.hasAssets.trim(),
        });
      }
      if (common.brandColors.trim()) {
        structuredAnswers.push({ label: 'Brand Colors', value: common.brandColors.trim() });
      }
      if (common.preferredStyle.trim()) {
        structuredAnswers.push({
          label: 'Preferred Website Style',
          value: common.preferredStyle.trim(),
        });
      }
      if (common.timeline.trim()) {
        structuredAnswers.push({ label: 'Target Timeline', value: common.timeline.trim() });
      }
      if (common.budget.trim()) {
        structuredAnswers.push({ label: 'Approximate Budget', value: common.budget.trim() });
      }
      if (common.additionalNotes.trim()) {
        structuredAnswers.push({
          label: 'Additional Notes & Inspiration',
          value: common.additionalNotes.trim(),
        });
      }

      await submitWebsiteForm({
        formType: 'intake',
        categorySlug: activeCategoryDef.slug,
        categoryName: activeCategoryDef.name,
        fullName: common.fullName.trim(),
        businessName: common.businessName.trim(),
        email: common.email.trim(),
        phone: common.phone.trim(),
        serviceArea: common.serviceArea.trim(),
        referralCode: common.referralCode.trim().toUpperCase(),
        sourcePath: `/${activeCategoryDef.slug}`,
        answers: structuredAnswers,
        website_hp: common.website_hp,
      });

      setIsSubmitted(true);
      setCommon(INITIAL_COMMON_STATE);
      setSpecificAnswers({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to submit your request right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl mx-auto py-16 px-6 bg-white rounded-[2.5rem] border border-slate-100 shadow-xl text-center"
      >
        <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-8">
          <CheckCircle size={40} />
        </div>
        <h2 className="text-3xl font-extrabold text-blue-950 mb-4 font-display">
          Request Received!
        </h2>
        <p className="text-slate-600 font-medium mb-10 leading-relaxed max-w-lg mx-auto">
          Thank you for submitting your{' '}
          <span className="font-bold text-blue-950">
            {activeCategoryDef?.name || 'website'}
          </span>{' '}
          project details! We received your submission and will follow up within 24 hours. If we
          need your logo or photos for your free preview, we&apos;ll reach out using your contact
          info.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIsSubmitted(false);
              navigate('/forms');
            }}
            className="px-8 py-3.5 bg-blue-950 hover:bg-blue-900 text-white font-extrabold rounded-xl uppercase tracking-widest text-xs transition-colors cursor-pointer"
          >
            Back to All Categories
          </button>
          <Link
            to="/"
            className="px-8 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold rounded-xl uppercase tracking-widest text-xs transition-colors"
          >
            Return Home
          </Link>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-8">
      {!selectedCategory ? (
        <div className="space-y-12">
          <div className="text-center">
            <h2 className="text-2xl md:text-4xl font-extrabold text-blue-950 font-display mb-4">
              Choose your <span className="text-orange-500">industry</span> to start the quote form
            </h2>
            <p className="text-slate-500 font-bold text-lg max-w-2xl mx-auto">
              Every form is hosted right here on our website — pick your industry for tailored
              questions and a fast, personalized quote.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.id}
                  to={`/${cat.slug}`}
                  className="block rounded-[2rem] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                >
                  <motion.div
                    whileHover={{ y: -5, scale: 1.02 }}
                    className="p-8 rounded-[2rem] border border-slate-100 shadow-sm bg-white text-left group transition-all hover:shadow-xl hover:border-blue-100 h-full flex flex-col justify-between"
                  >
                    <div>
                      <div
                        className={`w-14 h-14 ${cat.bg} ${cat.color} rounded-2xl flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform`}
                      >
                        <Icon size={28} />
                      </div>
                      <h3 className="text-xl font-extrabold text-blue-950 mb-1 font-display">
                        {cat.name}
                      </h3>
                      <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wide mb-2">
                        {cat.cardEyebrow}
                      </p>
                      <p className="text-sm text-slate-600 font-medium leading-snug mb-5">
                        {cat.cardDescription}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-bold text-orange-600 uppercase tracking-widest">
                      Start form{' '}
                      <ArrowRight
                        size={14}
                        className="group-hover:translate-x-1 transition-transform"
                      />
                    </div>
                  </motion.div>
                </Link>
              );
            })}
          </div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl overflow-hidden max-w-4xl mx-auto"
        >
          <div className="p-4 sm:px-8 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate('/forms')}
              className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-blue-700 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} /> Back to Categories
            </button>
            <div className="text-[11px] font-black text-blue-950 uppercase tracking-widest">
              {activeCategoryDef?.name || selectedCategory} Quote Form
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-10 md:p-12 space-y-10">
            {/* Hidden anti-spam honeypot field */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="intake-website-hp">Leave this blank</label>
              <input
                id="intake-website-hp"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={common.website_hp}
                onChange={(e) => updateCommon('website_hp', e.target.value)}
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-800 flex items-start gap-3"
              >
                <AlertCircle size={18} className="shrink-0 mt-0.5 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* STEP 1: CONTACT & BUSINESS ESSENTIALS */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-l-4 border-orange-500 pl-4">
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-widest">
                  Step 1
                </span>
                <h3 className="text-xl font-extrabold text-blue-950 font-display">
                  Contact &amp; Business Essentials
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Full Name / Owner Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={common.fullName}
                    onChange={(e) => updateCommon('fullName', e.target.value)}
                    placeholder="Your full name"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Business Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={common.businessName}
                    onChange={(e) => updateCommon('businessName', e.target.value)}
                    placeholder="Official business name"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Phone Number *
                  </label>
                  <input
                    required
                    type="tel"
                    value={common.phone}
                    onChange={(e) => updateCommon('phone', e.target.value)}
                    placeholder="(555) 123-4567"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Email Address *
                  </label>
                  <input
                    required
                    type="email"
                    value={common.email}
                    onChange={(e) => updateCommon('email', e.target.value)}
                    placeholder="you@yourbusiness.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    City / Service Area {selectedCategory === 'landing-pages' ? '(Optional)' : '*'}
                  </label>
                  <input
                    required={selectedCategory !== 'landing-pages'}
                    type="text"
                    value={common.serviceArea}
                    onChange={(e) => updateCommon('serviceArea', e.target.value)}
                    placeholder="e.g. Newark, Jersey City & Northern NJ"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                {selectedCategory !== 'landing-pages' && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                      Business Address (Optional)
                    </label>
                    <input
                      type="text"
                      value={common.businessAddress}
                      onChange={(e) => updateCommon('businessAddress', e.target.value)}
                      placeholder="Physical shop or office address"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Current Website (If Any)
                  </label>
                  <input
                    type="text"
                    value={common.existingWebsite}
                    onChange={(e) => updateCommon('existingWebsite', e.target.value)}
                    placeholder="https://yourwebsite.com or None"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Instagram / Facebook / Google Profile (Optional)
                  </label>
                  <input
                    type="text"
                    value={common.socialMedia}
                    onChange={(e) => updateCommon('socialMedia', e.target.value)}
                    placeholder="@yourbusiness or link"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Tell Us About Your Business *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={common.businessDescription}
                    onChange={(e) => updateCommon('businessDescription', e.target.value)}
                    placeholder="What makes your business stand out, and what kind of customers do you want more of?"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>
              </div>
            </div>

            {/* STEP 2: TAILORED INDUSTRY-SPECIFIC QUESTIONS */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-l-4 border-blue-600 pl-4">
                <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">
                  Step 2
                </span>
                <h3 className="text-xl font-extrabold text-blue-950 font-display">
                  {activeCategoryDef?.name || 'Industry'} Specifics
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activeQuestions.map((q) => {
                  const spanClass = q.colSpan === 'full' ? 'md:col-span-2' : '';
                  const currentVal = specificAnswers[q.id];

                  if (q.type === 'checkboxes') {
                    const selected = Array.isArray(currentVal) ? currentVal : [];
                    return (
                      <div key={q.id} className={`space-y-2.5 ${spanClass}`}>
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">
                          {q.label} {q.required ? '*' : ''}
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {(q.options || []).map((option) => {
                            const isChecked = selected.includes(option);
                            return (
                              <label
                                key={option}
                                className={`flex items-center gap-3 p-3 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                                  isChecked
                                    ? 'bg-blue-50 border-blue-300 text-blue-950'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) =>
                                    toggleSpecificCheckbox(q.id, option, e.target.checked)
                                  }
                                  className="w-4 h-4 accent-blue-600 rounded"
                                />
                                <span>{option}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  if (q.type === 'radio') {
                    const selected = typeof currentVal === 'string' ? currentVal : '';
                    return (
                      <div key={q.id} className={`space-y-2.5 ${spanClass}`}>
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">
                          {q.label} {q.required ? '*' : ''}
                        </label>
                        <div className="flex flex-wrap gap-2.5">
                          {(q.options || []).map((option) => {
                            const isChecked = selected === option;
                            return (
                              <label
                                key={option}
                                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                                  isChecked
                                    ? 'bg-blue-50 border-blue-300 text-blue-950'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${q.id}`}
                                  value={option}
                                  checked={isChecked}
                                  onChange={(e) => updateSpecificText(q.id, e.target.value)}
                                  className="accent-blue-600"
                                />
                                <span>{option}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  if (q.type === 'select') {
                    const selected = typeof currentVal === 'string' ? currentVal : '';
                    return (
                      <div key={q.id} className={`space-y-1.5 ${spanClass}`}>
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">
                          {q.label} {q.required ? '*' : ''}
                        </label>
                        <select
                          required={q.required}
                          value={selected}
                          onChange={(e) => updateSpecificText(q.id, e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all cursor-pointer"
                        >
                          <option value="">Select an option...</option>
                          {(q.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }

                  if (q.type === 'textarea') {
                    const val = typeof currentVal === 'string' ? currentVal : '';
                    return (
                      <div key={q.id} className={`space-y-1.5 ${spanClass}`}>
                        <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">
                          {q.label} {q.required ? '*' : ''}
                        </label>
                        <textarea
                          required={q.required}
                          rows={3}
                          value={val}
                          onChange={(e) => updateSpecificText(q.id, e.target.value)}
                          placeholder={q.placeholder}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                        />
                      </div>
                    );
                  }

                  const val = typeof currentVal === 'string' ? currentVal : '';
                  return (
                    <div key={q.id} className={`space-y-1.5 ${spanClass}`}>
                      <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">
                        {q.label} {q.required ? '*' : ''}
                      </label>
                      <input
                        type="text"
                        required={q.required}
                        value={val}
                        onChange={(e) => updateSpecificText(q.id, e.target.value)}
                        placeholder={q.placeholder}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* STEP 3: DESIGN, TIMELINE, BUDGET & REFERRAL CODE */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-l-4 border-emerald-600 pl-4">
                <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                  Step 3
                </span>
                <h3 className="text-xl font-extrabold text-blue-950 font-display">
                  Branding, Timeline &amp; Referral Code
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Do You Have a Logo &amp; Business Photos Ready?
                  </label>
                  <select
                    value={common.hasAssets}
                    onChange={(e) => updateCommon('hasAssets', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all cursor-pointer"
                  >
                    <option value="">Select an option...</option>
                    <option value="Yes — I have my logo and photos ready">
                      Yes — I have my logo and photos ready
                    </option>
                    <option value="Partially — I have some photos or a logo">
                      Partially — I have some photos or a logo
                    </option>
                    <option value="No — I need help with branding/stock photos">
                      No — I need help with branding/stock photos
                    </option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Brand Colors (Optional)
                  </label>
                  <input
                    type="text"
                    value={common.brandColors}
                    onChange={(e) => updateCommon('brandColors', e.target.value)}
                    placeholder="e.g. Navy & Orange, Black & Gold, or Not sure"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Preferred Style
                  </label>
                  <select
                    value={common.preferredStyle}
                    onChange={(e) => updateCommon('preferredStyle', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all cursor-pointer"
                  >
                    <option value="">Select preferred style...</option>
                    {STYLE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Target Timeline
                  </label>
                  <select
                    value={common.timeline}
                    onChange={(e) => updateCommon('timeline', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all cursor-pointer"
                  >
                    <option value="">When would you like to launch?</option>
                    {TIMELINE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Approximate Budget
                  </label>
                  <select
                    value={common.budget}
                    onChange={(e) => updateCommon('budget', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all cursor-pointer"
                  >
                    <option value="">Select budget range...</option>
                    {BUDGET_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    Additional Notes or Example Websites You Like (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={common.additionalNotes}
                    onChange={(e) => updateCommon('additionalNotes', e.target.value)}
                    placeholder="Share any special features, inspiration links, or questions for our team."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2 pt-2 border-t border-slate-100">
                  <label
                    htmlFor="intake-referral-code"
                    className="text-[11px] font-black text-slate-500 uppercase tracking-wider"
                  >
                    Do you have a referral code?{' '}
                    <span className="font-semibold text-slate-400 normal-case">(Optional — 5% off your project)</span>
                  </label>
                  <input
                    id="intake-referral-code"
                    type="text"
                    value={common.referralCode}
                    onChange={(e) => updateCommon('referralCode', e.target.value)}
                    placeholder="Enter referral code (e.g. MV4821)"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-bold font-mono uppercase tracking-wider text-slate-900 focus:ring-2 focus:ring-orange-500 focus:bg-white outline-none transition-all placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-extrabold rounded-2xl text-base sm:text-lg shadow-xl shadow-blue-900/20 transition-all flex items-center justify-center gap-3 uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Sending Request...
                </>
              ) : (
                <>
                  <Send size={18} />
                  Submit {activeCategoryDef?.name || 'Website'} Request
                </>
              )}
            </button>
          </form>
        </motion.div>
      )}
    </div>
  );
}
