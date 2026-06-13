import { useState, ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Upload,
  Image,
} from 'lucide-react';
import type { CategoryDef } from '../data/categories';

export type IntakeFormViewProps = {
  categories: CategoryDef[];
  selectedCategory: string | null;
};

export default function IntakeFormView({ categories, selectedCategory }: IntakeFormViewProps) {
  const navigate = useNavigate();
  const backToCategoryPicker = () => {
    navigate('/form');
  };

  const [formData, setFormData] = useState<any>({
    businessName: '',
    ownerName: '',
    phone: '',
    email: '',
    businessAddress: '',
    serviceArea: '',
    businessDescription: '',
    customCategory: '',
    projectDescription: '',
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
  const [photosNotice, setPhotosNotice] = useState<string | null>(null);

  const MAX_PROJECT_PHOTOS = 5;

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    setFormData((prev: any) => ({ ...prev, [name]: val }));
  };

  const handlePhotosChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    setPhotosNotice(null);
    if (!input.files) return;
    if (input.files.length <= MAX_PROJECT_PHOTOS) return;
    const dt = new DataTransfer();
    for (let i = 0; i < MAX_PROJECT_PHOTOS; i++) {
      dt.items.add(input.files[i]);
    }
    input.files = dt.files;
    setPhotosNotice(`Maximum ${MAX_PROJECT_PHOTOS} photos. Extra files were not included.`);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Replace with your Formspree ID. You can sign up at formspree.io 
    // with the unique ID they give you for your form.
    const FORMSPREE_ID = "mkoylqby"; 
    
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
      const n = Math.min(photosInput.files.length, MAX_PROJECT_PHOTOS);
      for (let i = 0; i < n; i++) {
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
            navigate('/form');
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
            <h2 className="text-2xl md:text-4xl font-extrabold text-blue-950 font-display mb-4">
              Choose your <span className="text-orange-500">industry</span> to start the quote form
            </h2>
            <p className="text-slate-500 font-bold text-lg max-w-2xl mx-auto">
              Select a category for a tailored intake — plumber website design, salon website design, restaurant sites,
              lead generation websites, and more.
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
                    className="p-8 rounded-[2rem] border border-slate-100 shadow-sm bg-white text-left group transition-all hover:shadow-xl hover:border-blue-100 h-full"
                  >
                    <div className={`w-14 h-14 ${cat.bg} ${cat.color} rounded-2xl flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform`}>
                      <Icon size={28} />
                    </div>
                    <h3 className="text-xl font-extrabold text-blue-950 mb-1 font-display">{cat.name}</h3>
                    <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wide mb-2">{cat.cardEyebrow}</p>
                    <p className="text-sm text-slate-600 font-medium leading-snug mb-4">{cat.cardDescription}</p>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest">
                      Start form <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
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
          <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <button 
              onClick={backToCategoryPicker}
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
                  <p className="text-[10px] text-slate-400 font-bold uppercase mb-4">
                    Up to {MAX_PROJECT_PHOTOS} images (JPG, PNG, WebP)
                  </p>
                  <input 
                    name="photos"
                    type="file" 
                    multiple
                    accept="image/*"
                    onChange={handlePhotosChange}
                    className="block w-full text-[10px] text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[10px] file:font-black file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                  />
                  {photosNotice ? (
                    <p className="text-[10px] font-bold text-orange-600 mt-3" role="status">
                      {photosNotice}
                    </p>
                  ) : null}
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

                
                {selectedCategory === 'nail-salons' && (
                  <>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Services & packages</label>
                      <textarea name="services" placeholder="Manicures, pedicures, gel, acrylic — include pricing tiers if possible" rows={3} value={formData.services} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Booking system</label>
                      <input name="bookingSystem" placeholder="E.g. Square, GlossGenius, Fresha, or walk-in only" value={formData.bookingSystem} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Staff or technicians</label>
                      <input name="staff" placeholder="Names shown to clients (optional)" value={formData.staff} onChange={handleInputChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold" />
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

                {selectedCategory === 'other' && (
                  <>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Business Category *</label>
                      <input
                        name="customCategory"
                        value={formData.customCategory}
                        onChange={handleInputChange}
                        required
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                        placeholder="Enter your industry or business type"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider">Project Description *</label>
                      <textarea
                        name="projectDescription"
                        rows={4}
                        value={formData.projectDescription}
                        onChange={handleInputChange}
                        required
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                        placeholder="Describe your website goals, target customers, and what you want the site to do"
                      />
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

}
