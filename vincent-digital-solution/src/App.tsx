/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, ReactNode, useRef, ChangeEvent, FormEvent } from 'react';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Globe, 
  Layout, 
  Target, 
  Smartphone, 
  CheckCircle, 
  MessageSquare, 
  Menu, 
  X, 
  ArrowRight,
  Monitor,
  Search,
  Instagram,
  Facebook,
  Linkedin,
  ChevronDown,
  Droplets,
  Scissors,
  Utensils,
  Wrench,
  HardHat,
  MousePointer2,
  Leaf,
  Sparkles,
  Eraser,
  Upload,
  Image,
  ArrowLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import vincentLogo from './assets/VincentDigital.png';

const colors = {
  dark: '#0f172a', // Slate 900
  darker: '#020617', // Slate 950
  accent: '#f97316', // Orange 500
  light: '#f8fafc', // Slate 50
  white: '#ffffff',
};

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

const IntakeFormView = ({ categories, selectedCategory, setSelectedCategory }: { 
  categories: any[], 
  selectedCategory: string | null, 
  setSelectedCategory: (id: string | null) => void 
}) => {
  const [formData, setFormData] = useState<any>({
    businessName: '',
    ownerName: '',
    phone: '',
    email: '',
    businessAddress: '',
    serviceArea: '',
    businessDescription: '',
    socialMedia: '',
    existingWebsite: '',
    additionalNotes: '',
    // Category specific
    services: '',
    emergencyOption: false,
    quoteBookingPreference: '',
    pricing: '',
    bookingSystem: '',
    staff: '',
    menuUpload: '',
    reservations: false,
    orderingOption: '',
    towing: false,
    certifications: '',
    quoteRequest: false,
    siteVisits: false,
    projects: '',
    campaignGoal: '',
    targetAudience: '',
    brandAssets: '',
    seasonalWork: '',
    projectPhotos: '',
    cleaningType: '',
    recurringService: false,
  });
  
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    setFormData((prev: any) => ({ ...prev, [name]: val }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Replace with your Formspree ID. You can sign up at formspree.io 
    // with the unique ID they give you for your form.
    const FORMSPREE_ID = "xlgzzrbv"; 
    
    // Create FormData for submission (supports file uploads better than JSON)
    const data = new FormData();
    
    // Add business category
    data.append('business_category', selectedCategory || 'unknown');
    
    // Append all text fields
    Object.keys(formData).forEach(key => {
      if (typeof formData[key] === 'boolean') {
        data.append(key, formData[key] ? 'Yes' : 'No');
      } else if (formData[key] !== undefined && formData[key] !== null && formData[key] !== '') {
        data.append(key, formData[key]);
      }
    });

    // Capture file inputs
    const formElement = e.target as HTMLFormElement;
    const logoInput = formElement.querySelector('input[name="logo"]') as HTMLInputElement;
    const photosInput = formElement.querySelector('input[name="photos"]') as HTMLInputElement;

    if (logoInput && logoInput.files && logoInput.files[0]) {
      data.append('logo', logoInput.files[0]);
    }
    
    if (photosInput && photosInput.files) {
      for (let i = 0; i < photosInput.files.length; i++) {
        data.append(`photo_${i + 1}`, photosInput.files[i]);
      }
    }

    try {
      const response = await fetch(`https://formspree.io/f/${FORMSPREE_ID}`, {
        method: "POST",
        body: data,
        headers: {
          'Accept': 'application/json'
        }
      });

      if (response.ok) {
        setIsSubmitted(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const errorData = await response.json();
        const errorMessage = errorData.errors ? errorData.errors.map((err: any) => err.message).join(', ') : "Submission failed";
        alert(`Issue: ${errorMessage}. Please check if your Formspree form is confirmed.`);
      }
    } catch (error) {
      console.error("Submission error:", error);
      alert("Network error. Please check your connection or Formspree status.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl mx-auto py-20 text-center"
      >
        <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-8">
          <CheckCircle size={40} />
        </div>
        <h2 className="text-3xl font-extrabold text-blue-950 mb-4 font-display">Submission Successful!</h2>
        <p className="text-slate-600 font-bold mb-10 leading-relaxed">
          Thank you for submitting your information. We will review your request and contact you shortly about your website project.
        </p>
        <button 
          onClick={() => {
            setIsSubmitted(false);
            setSelectedCategory(null);
          }}
          className="px-8 py-3 bg-blue-900 text-white font-extrabold rounded-xl uppercase tracking-widest text-sm"
        >
          Back to Categories
        </button>
      </motion.div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-8">
      {!selectedCategory ? (
        <div className="space-y-12">
          <div className="text-center">
            <h2 className="text-3xl md:text-5xl font-extrabold text-blue-950 font-display mb-4">Start Your <span className="text-orange-500">Website Request</span></h2>
            <p className="text-slate-500 font-bold text-lg">Select your business category to begin the onboarding process.</p>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((cat) => (
              <motion.button
                key={cat.id}
                whileHover={{ y: -5, scale: 1.02 }}
                onClick={() => setSelectedCategory(cat.id)}
                className={`p-8 rounded-[2rem] border border-slate-100 shadow-sm bg-white text-left group transition-all hover:shadow-xl hover:border-blue-100`}
              >
                <div className={`w-14 h-14 ${cat.bg} ${cat.color} rounded-2xl flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform`}>
                  <cat.icon size={28} />
                </div>
                <h3 className="text-xl font-extrabold text-blue-950 mb-2 font-display">{cat.name}</h3>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest">
                  Start Form <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl overflow-hidden max-w-4xl mx-auto"
        >
          <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <button 
              onClick={() => setSelectedCategory(null)}
              className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-blue-600 flex items-center gap-2 transition-colors"
            >
              <ArrowLeft size={14} /> Back to Categories
            </button>
            <div className="text-[10px] font-black text-blue-900 uppercase tracking-widest">
              Category: {categories.find(c => c.id === selectedCategory)?.name}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-8 md:p-12 space-y-10 focus-within:ring-0">
            {/* Common Required Info */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-l-4 border-orange-500 pl-4">
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-widest">Step 1</span>
                <h3 className="text-xl font-extrabold text-blue-950 font-display">Business Essentials</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Business Name *</label>
                  <input 
                    name="businessName"
                    required
                    value={formData.businessName}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                    placeholder="Enter official business name"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Owner Name *</label>
                  <input 
                    name="ownerName"
                    required
                    value={formData.ownerName}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                    placeholder="Full name of owner"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Phone Number *</label>
                  <input 
                    type="tel"
                    name="phone"
                    required
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                    placeholder="Best contact number"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Email Address *</label>
                  <input 
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                    placeholder="Work or business email"
                  />
                </div>
                {selectedCategory !== 'landing-pages' && (
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Business Address (Optional)</label>
                    <input 
                      name="businessAddress"
                      value={formData.businessAddress}
                      onChange={handleInputChange}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                      placeholder="Physical shop or office location"
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Service Area *</label>
                  <input 
                    name="serviceArea"
                    required
                    value={formData.serviceArea}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                    placeholder="Cities or regions you cover"
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Short Business Description *</label>
                  <textarea 
                    name="businessDescription"
                    required
                    rows={3}
                    value={formData.businessDescription}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                    placeholder="What do you do? What makes you special?"
                  />
                </div>
              </div>
            </div>

            {/* Assets */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-l-4 border-blue-600 pl-4">
                <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Step 2</span>
                <h3 className="text-xl font-extrabold text-blue-950 font-display">Brand Assets</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="p-6 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center text-center">
                  <Upload size={32} className="text-slate-300 mb-4" />
                  <div className="text-sm font-bold text-blue-950 mb-1">Upload Business Logo</div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase mb-4">PNG, JPG, SVG Preferred</p>
                  <input 
                    name="logo"
                    type="file" 
                    accept="image/*"
                    className="block w-full text-[10px] text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[10px] file:font-black file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                  />
                </div>
                <div className="p-6 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center text-center">
                  <Image size={32} className="text-slate-300 mb-4" />
                  <div className="text-sm font-bold text-blue-950 mb-1">Work/Project Photos</div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase mb-4">Up to 5 images recommended</p>
                  <input 
                    name="photos"
                    type="file" 
                    multiple
                    accept="image/*"
                    className="block w-full text-[10px] text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[10px] file:font-black file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Category Specific Logic */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-l-4 border-orange-500 pl-4">
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-widest">Step 3</span>
                <h3 className="text-xl font-extrabold text-blue-950 font-display">Service Specifics</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {selectedCategory === 'plumbers' && (
                  <>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Services Offered</label>
                      <input name="services" value={formData.services} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" placeholder="E.g. Drain cleaning, pipe repair, boiler installation" />
                    </div>
                    <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
                      <input type="checkbox" name="emergencyOption" checked={formData.emergencyOption} onChange={handleInputChange} className="w-4 h-4 text-blue-600 rounded" />
                      <label className="text-xs font-bold text-blue-900">Do you offer 24/7 emergency service?</label>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Preference</label>
                        <select name="quoteBookingPreference" value={formData.quoteBookingPreference} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold">
                            <option value="">Select preference</option>
                            <option value="quote">Free Estimates</option>
                            <option value="booking">Online Booking</option>
                        </select>
                    </div>
                  </>
                )}

                {selectedCategory === 'barbers' && (
                  <>
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Services & Pricing</label>
                        <textarea name="services" placeholder="Haircuts, Beard trims, Shaves (Include pricing if possible)" rows={3} value={formData.services} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Booking System</label>
                        <input name="bookingSystem" placeholder="E.g. Booksy, Squire, or None" value={formData.bookingSystem} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Staff Members</label>
                        <input name="staff" placeholder="Names of barbers" value={formData.staff} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                  </>
                )}

                {selectedCategory === 'restaurants' && (
                  <>
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Ordering / Reservations</label>
                        <div className="flex flex-wrap gap-4">
                            <div className="flex items-center gap-2">
                                <input type="checkbox" name="reservations" checked={formData.reservations} onChange={handleInputChange} />
                                <span className="text-xs font-bold">Accept Reservations</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold">Online Ordering:</span>
                                <input name="orderingOption" placeholder="E.g. UberEats, DoorDash, Direct" value={formData.orderingOption} onChange={handleInputChange} className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1 text-xs" />
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Menu Upload URL (or type below)</label>
                        <textarea name="menuUpload" placeholder="Paster your menu items here..." rows={4} value={formData.menuUpload} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                  </>
                )}

                {selectedCategory === 'auto-repair' && (
                  <>
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Certifications & Expertise</label>
                        <input name="certifications" placeholder="E.g. ASE Certified, Brake Specialist" value={formData.certifications} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
                      <input type="checkbox" name="towing" checked={formData.towing} onChange={handleInputChange} />
                      <label className="text-xs font-bold text-blue-900">Do you offer towing services?</label>
                    </div>
                  </>
                )}

                {selectedCategory === 'construction' && (
                  <>
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Recent Projects Info</label>
                        <textarea name="projects" placeholder="Describe 2-3 recent successful projects..." rows={3} value={formData.projects} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="flex flex-wrap gap-4">
                        <div className="flex items-center gap-2">
                            <input type="checkbox" name="quoteRequest" checked={formData.quoteRequest} onChange={handleInputChange} />
                            <span className="text-xs font-bold">Need Quote Tool?</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <input type="checkbox" name="siteVisits" checked={formData.siteVisits} onChange={handleInputChange} />
                            <span className="text-xs font-bold">Offer Site Visits?</span>
                        </div>
                    </div>
                  </>
                )}

                {selectedCategory === 'landing-pages' && (
                  <>
                    <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Campaign Goal</label>
                        <input name="campaignGoal" placeholder="E.g. Sales, Email signups, Booking" value={formData.campaignGoal} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Target Audience</label>
                        <input name="targetAudience" placeholder="Who are you targeting?" value={formData.targetAudience} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">List Brand Assets Needed</label>
                        <textarea name="brandAssets" placeholder="E.g. Logo design, Copywriting, Video..." rows={2} value={formData.brandAssets} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                  </>
                )}

                {selectedCategory === 'landscaping' && (
                  <>
                    <div className="space-y-2 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Services Offered</label>
                        <input name="services" placeholder="Mowing, Hardscaping, Design, Irrigation..." value={formData.services} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Seasonal Work</label>
                        <input name="seasonalWork" placeholder="Snow removal, Spring cleanup..." value={formData.seasonalWork} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                  </>
                )}

                {selectedCategory === 'cleaners' && (
                  <>
                    <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Cleaning Type</label>
                        <select name="cleaningType" value={formData.cleaningType} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold">
                            <option value="">Select type</option>
                            <option value="residential">Residential</option>
                            <option value="commercial">Commercial</option>
                            <option value="both">Both</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
                      <input type="checkbox" name="recurringService" checked={formData.recurringService} onChange={handleInputChange} />
                      <label className="text-xs font-bold text-blue-900">Offer recurring plans?</label>
                    </div>
                  </>
                )}

              </div>
            </div>

            {/* Step 4: Social & Notes */}
            <div className="space-y-6">
              <div className="flex items-center gap-3 border-l-4 border-blue-600 pl-4">
                <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">Step 4</span>
                <h3 className="text-xl font-extrabold text-blue-950 font-display">Online Presence & Notes</h3>
              </div>
              <div className="grid grid-cols-1 gap-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Social Media Links</label>
                    <input name="socialMedia" value={formData.socialMedia} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" placeholder="FB, IG, LinkedIn..." />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Existing Website (If any)</label>
                    <input name="existingWebsite" value={formData.existingWebsite} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" placeholder="https://..." />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Additional Notes</label>
                  <textarea name="additionalNotes" rows={3} value={formData.additionalNotes} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" placeholder="Anything else we should know?" />
                </div>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full py-5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-extrabold rounded-2xl text-lg shadow-xl shadow-blue-900/20 transition-all flex items-center justify-center gap-3 uppercase tracking-widest"
            >
              {isSubmitting ? 'Sending Request...' : 'Submit Complete Intake'}
            </button>
          </form>
        </motion.div>
      )}
    </div>
  );
};

export default function App() {
  const [currentView, setCurrentView] = useState<'landing' | 'form'>('landing');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    websiteType: '',
    otherWebsiteType: '',
    business: ''
  });
  const [isSubmitted, setIsSubmitted] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const handleNavLinkClick = (link: { name: string, href: string, view?: string }) => {
    setIsMenuOpen(false);
    if (link.view && link.view !== currentView) {
      setCurrentView(link.view as 'landing' | 'form');
      if (link.view === 'form') {
        setSelectedCategory(null);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (link.href === '#') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const id = link.href.replace('#', '');
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const categories = [
    { id: 'plumbers', name: 'Plumbers', icon: Droplets, color: 'text-blue-500', bg: 'bg-blue-50' },
    { id: 'barbers', name: 'Barbers', icon: Scissors, color: 'text-orange-500', bg: 'bg-orange-50' },
    { id: 'restaurants', name: 'Restaurants', icon: Utensils, color: 'text-red-500', bg: 'bg-red-50' },
    { id: 'auto-repair', name: 'Auto Repair', icon: Wrench, color: 'text-slate-700', bg: 'bg-slate-100' },
    { id: 'construction', name: 'Construction', icon: HardHat, color: 'text-yellow-600', bg: 'bg-yellow-50' },
    { id: 'landing-pages', name: 'Landing Pages', icon: MousePointer2, color: 'text-purple-600', bg: 'bg-purple-50' },
    { id: 'landscaping', name: 'Landscaping', icon: Leaf, color: 'text-green-600', bg: 'bg-green-50' },
    { id: 'nail-salons', name: 'Nail Salons', icon: Sparkles, color: 'text-pink-500', bg: 'bg-pink-50' },
    { id: 'cleaners', name: 'Cleaners', icon: Eraser, color: 'text-cyan-500', bg: 'bg-cyan-50' },
  ];

  const scrollToContact = () => {
    setIsMenuOpen(false);
    if (currentView !== 'landing') {
      setCurrentView('landing');
      setTimeout(() => {
        document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
        nameInputRef.current?.focus();
      }, 100);
    } else {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 800);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    // Replace with your Formspree ID. You can sign up at formspree.io 
    // with the unique ID they give you for your form.
    const FORMSPREE_ID = "xlgzzrbv"; 
    
    const data = new FormData();
    data.append('name', formData.name);
    data.append('business', formData.business);
    data.append('phone', formData.phone);
    data.append('email', formData.email);
    data.append('websiteType', formData.websiteType === 'Other' ? formData.otherWebsiteType : formData.websiteType);

    try {
      const response = await fetch(`https://formspree.io/f/${FORMSPREE_ID}`, {
        method: "POST",
        body: data,
        headers: {
          'Accept': 'application/json'
        }
      });

      if (response.ok) {
        setIsSubmitted(true);
        setFormData({
          name: '',
          phone: '',
          email: '',
          websiteType: '',
          otherWebsiteType: '',
          business: ''
        });
      } else {
        const errorData = await response.json();
        const errorMessage = errorData.errors ? errorData.errors.map((err: any) => err.message).join(', ') : "Submission failed";
        alert(`Issue: ${errorMessage}. Please check if your Formspree form is confirmed or check the browser console for details.`);
      }
    } catch (error) {
      console.error("Submission error:", error);
      alert("Network error mapping to Formspree. Please try again or check your internet connection.");
    }
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);

    // Deep linking support
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const catParam = params.get('category');

    if (viewParam === 'form') {
      setCurrentView('form');
      if (catParam) {
        setSelectedCategory(catParam);
      }
    }

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { name: 'Home', href: '#', view: 'landing' },
    { name: 'Services', href: '#services', view: 'landing' },
    { name: 'Who We Help', href: '#who-we-help', view: 'landing' },
    { name: 'Pricing', href: '#pricing', view: 'landing' },
    { name: 'About', href: '#about', view: 'landing' },
    { name: 'Contact', href: '#contact', view: 'landing' },
    { name: 'Form', href: '#form', view: 'form' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-orange-100 selection:text-orange-900 flex flex-col">
      {/* Navigation */}
      <nav 
        className={`sticky top-0 left-0 right-0 z-50 transition-all duration-300 bg-white/80 backdrop-blur-md border-b border-slate-100 px-4 md:px-8 py-3 md:py-4 flex justify-between items-center shrink-0`}
      >
        <div className="flex items-center gap-2 md:gap-3">
          <img 
            src={vincentLogo}
            alt="Vincent Digital Solution Logo"
            className="h-9 w-auto max-w-[min(200px,42vw)] md:h-11 md:max-w-[240px] object-contain object-left shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="flex flex-col md:flex-row md:items-center leading-tight md:gap-1.5">
            <span className="font-black text-sm md:text-xl tracking-tight text-blue-950 font-display uppercase md:normal-case">
              Vincent
            </span>
            <span className="font-bold text-[10px] md:text-xl tracking-tight text-blue-700 font-display uppercase md:normal-case md:font-medium">
              Digital Solution
            </span>
          </div>
        </div>
        
        {/* Desktop Nav Links */}
        <div className="hidden lg:flex gap-8 text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">
          {navLinks.map((link) => (
            <button 
              key={link.name} 
              onClick={() => handleNavLinkClick(link)}
              className={`hover:text-blue-600 transition-colors uppercase cursor-pointer ${currentView === link.view ? 'text-blue-600' : ''}`}
            >
              {link.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          <a 
            href="tel:8627748324"
            className="px-4 py-2 md:px-6 md:py-2.5 bg-blue-950 text-white rounded-full text-[10px] md:text-sm font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-blue-950/20 hover:bg-blue-900 transition-all active:scale-95"
          >
            <Phone size={14} className="md:w-4 md:h-4" />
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
              {navLinks.map((link) => (
                <button 
                  key={link.name} 
                  onClick={() => handleNavLinkClick(link)}
                  className={`text-left text-lg font-bold hover:text-orange-500 ${currentView === link.view ? 'text-orange-500' : 'text-slate-900'}`}
                >
                  {link.name}
                </button>
              ))}
              <button 
                onClick={scrollToContact}
                className="bg-orange-500 text-white text-center py-4 rounded-xl font-bold text-lg mt-2"
              >
                Get Started
              </button>
              <a 
                href="tel:8627748324"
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
        {currentView === 'landing' ? (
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
              
              {/* WHAT WE DO (Services) */}
              <div id="services" className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col justify-between group">
                <div>
                  <div className="flex items-center justify-between mb-8">
                    <h3 className="font-extrabold text-blue-950 text-xl font-display uppercase tracking-wider">What We Do</h3>
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 group-hover:text-blue-600 transition-colors">
                      <Layout size={20} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pb-4">
                    {[
                      { label: 'Web Design', sub: 'Conversion Optimized' },
                      { label: 'Landing Pages', sub: 'Direct Lead Gen' },
                      { label: 'Google SEO', sub: 'Visibility Boost' },
                      { label: 'Mobile First', sub: 'Perfect on Phones' }
                    ].map((s) => (
                      <div key={s.label} className="p-4 bg-slate-50 rounded-2xl hover:bg-blue-50 transition-colors border border-transparent hover:border-blue-100 cursor-default">
                        <div className="text-blue-900 mb-1 font-extrabold text-sm">{s.label}</div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">{s.sub}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <a href="#contact" className="text-blue-600 font-bold text-sm flex items-center gap-2 hover:gap-3 transition-all mt-4">
                  Learn about our process <ArrowRight size={16} />
                </a>
              </div>

              {/* WHO WE WORK WITH */}
              <div id="who-we-help" className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-extrabold text-blue-950 text-xl font-display uppercase tracking-wider">Who We Help</h3>
                  <Target size={20} className="text-slate-300" />
                </div>
                <p className="text-sm font-bold text-slate-400 mb-8 uppercase tracking-tight">Getting customers for local services.</p>
                <div className="flex flex-wrap gap-2 mb-8">
                  {['Plumbers', 'Barbers', 'Restaurants', 'Auto Repair', 'Construction', 'Landing Pages', 'Landscaping', 'Nail Salons', 'Cleaners'].map((tag) => (
                    <span key={tag} className="px-4 py-2 bg-blue-50 text-blue-800 text-[11px] font-extrabold rounded-xl uppercase tracking-wider border border-blue-100/50">
                      {tag}
                    </span>
                  ))}
                </div>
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
                      Thank you for reaching out. Please check your email app to send the final message. We'll get back to you within 24 hours.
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
                      <a href="tel:8627748324" className="flex items-center gap-3 text-slate-300 hover:text-orange-500 transition-colors group">
                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center group-hover:bg-orange-500/20">
                          <Phone size={14} className="text-orange-500" />
                        </div>
                        <span className="text-sm font-bold tracking-tight">862-774-8324</span>
                      </a>
                      <a href="mailto:vincentdigitalsolution@gmail.com" className="flex items-center gap-3 text-slate-300 hover:text-orange-500 transition-colors group">
                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center group-hover:bg-orange-500/20">
                          <Mail size={14} className="text-orange-500" />
                        </div>
                        <span className="text-sm font-bold tracking-tight">vincentdigitalsolution@gmail.com</span>
                      </a>
                    </div>

                    <form className="grid grid-cols-2 gap-3" onSubmit={handleSubmit}>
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

                      <button type="submit" className="col-span-2 py-4 bg-blue-600 hover:bg-blue-700 rounded-xl text-xs font-extrabold uppercase tracking-[0.2em] transition-all active:scale-[0.98] mt-1 shadow-lg shadow-blue-900/50">
                        Send Message & Submit
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <IntakeFormView 
            categories={categories} 
            selectedCategory={selectedCategory} 
            setSelectedCategory={setSelectedCategory} 
          />
        )}
      </main>

      {/* PRICING SECTION */}
      <section id="pricing" className="px-4 lg:px-6 mb-4 lg:mb-6">
        <div className="bg-blue-50 rounded-[2.5rem] border border-blue-100 p-8 md:p-12 lg:p-16 relative overflow-hidden text-center">
          <div className="absolute top-0 left-0 w-64 h-64 bg-blue-100 rounded-full -ml-32 -mt-32 blur-3xl opacity-50"></div>
          
          <div className="relative z-10 max-w-3xl mx-auto">
            <span className="text-blue-600 font-extrabold tracking-[0.2em] uppercase text-[10px] mb-4 block">Fair & Transparent</span>
            <h2 className="text-3xl md:text-5xl font-extrabold text-blue-950 font-display mb-8 leading-tight">
              Pricing Built Around <span className="text-orange-500">Your Needs</span>
            </h2>
            <p className="text-slate-600 font-bold text-lg md:text-xl leading-relaxed mb-10">
              The price of your project depends on the <span className="text-blue-900">complexity and specific goals</span> of the website you want to build. 
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-blue-100">
                <div className="text-orange-500 font-black text-2xl mb-2 font-display">Custom</div>
                <div className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">Tailored Quotes</div>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-blue-100">
                <div className="text-blue-900 font-black text-2xl mb-2 font-display">Simple</div>
                <div className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">No Hidden Fees</div>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-blue-100">
                <div className="text-blue-900 font-black text-2xl mb-2 font-display">Valuable</div>
                <div className="text-xs font-extrabold text-slate-400 uppercase tracking-widest">Growth Driven</div>
              </div>
            </div>

            <p className="text-slate-500 font-medium mb-8 italic">
              "We believe in providing real value for local businesses. As we move forward and discuss your vision, we'll provide a straightforward quote that fits your budget and goals."
            </p>
            
            <button 
              onClick={scrollToContact}
              className="px-10 py-4 bg-blue-900 text-white font-extrabold rounded-2xl shadow-xl shadow-blue-900/20 hover:scale-105 active:scale-95 transition-all uppercase tracking-widest text-sm"
            >
              Let's Discuss Your Project
            </button>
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
                Vincent Digital Solution helps local businesses grow online through modern websites and landing pages designed to generate calls and leads.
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
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 px-8 py-6 flex flex-col md:flex-row justify-between items-center gap-6 shrink-0 mt-8">
        <div className="flex items-center gap-3">
          <img 
            src={vincentLogo}
            alt="Vincent Digital Solution Logo"
            className="h-7 w-auto max-w-[140px] object-contain object-left shrink-0 opacity-90"
            referrerPolicy="no-referrer"
          />
          <span className="text-xs font-extrabold text-blue-950 uppercase tracking-widest">Vincent Digital</span>
        </div>
        
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">
          &copy; {new Date().getFullYear()} Vincent Digital Solution. Designed for results.
        </p>
        
        <div className="flex gap-3">
          <a 
            href="https://www.facebook.com/vincentdigitalsolution1" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-all"
            title="Facebook"
          >
            <Facebook size={14} />
          </a>
          <a 
            href="https://www.instagram.com/vincentdigitalsolution1" 
            target="_blank" 
            rel="noopener noreferrer"
            className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-all"
            title="Instagram"
          >
            <Instagram size={14} />
          </a>
        </div>
      </footer>

      {/* FLOATING ACTION BUTTON */}
      <div className="fixed bottom-8 right-8 z-50 flex items-center gap-3">
        <a 
          href="tel:8627748324"
          className="hidden sm:block bg-white px-5 py-2.5 rounded-full shadow-2xl border border-slate-100 text-[10px] font-extrabold text-blue-900 uppercase tracking-widest hover:text-orange-500 transition-colors"
        >
          Call Now
        </a>
        <a 
          href="tel:8627748324" 
          className="w-14 h-14 bg-orange-500 text-white rounded-full shadow-[0_0_50px_rgba(249,115,22,0.4)] flex items-center justify-center hover:scale-110 active:scale-90 transition-transform group"
        >
          <Phone size={24} className="group-hover:rotate-12 transition-transform" />
          <span className="absolute inset-0 rounded-full border-4 border-orange-500 animate-ping opacity-20"></span>
        </a>
      </div>
    </div>
  );
}
