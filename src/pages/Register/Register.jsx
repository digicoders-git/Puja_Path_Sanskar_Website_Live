import { useState, useRef, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import api from "../../api/axiosInstance"
import regBg from "../../assets/registration_bg.png"
import { FaUser } from "react-icons/fa"
import { FiLock, FiGlobe, FiClock, FiShield } from "react-icons/fi"
import { useLogin } from "../../context/LoginContext"
import { Sparkles, CheckCircle2, Upload, MapPin, Loader2, Search } from "lucide-react"
import { useTranslation } from "react-i18next"

const inputCls = "w-full bg-white/70 backdrop-blur-sm border border-gray-200 rounded-lg px-4 py-3.5 text-sm outline-none focus:border-[#e8621a] focus:ring-4 focus:ring-[#e8621a]/10 transition-all text-gray-700 placeholder-gray-400 font-medium shadow-sm"
const labelCls = "text-[11px] font-bold text-gray-500 uppercase tracking-widest mb-2 block group-focus-within:text-[#e8621a] transition-colors"
const RequiredStar = () => <span className="text-red-500 ml-1">*</span>

const FilePreview = ({ file, type = "image", onRemove }) => {
  if (!file) return null;
  const url = URL.createObjectURL(file);
  return (
    <div className="relative mt-2 group w-full max-w-[200px]">
      <div className="rounded-xl overflow-hidden border-2 border-[#e8621a]/20 shadow-lg bg-gray-50 aspect-video flex items-center justify-center">
        {type === "image" ? (
          <img src={url} alt="preview" className="w-full h-full object-cover" />
        ) : (
          <video src={url} className="w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center">
          <p className="text-white text-[10px] font-black uppercase tracking-widest">{type}</p>
        </div>
      </div>
      <button 
        type="button" 
        onClick={onRemove}
        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center text-xs shadow-lg hover:bg-red-600 transition-colors z-10"
      >✕</button>
    </div>
  );
};

const Register = () => {
  const [step, setStep] = useState(1)
  const [submitted, setSubmitted] = useState(false)
  const { openLogin } = useLogin()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const formSectionRef = useRef(null)

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const [formData, setFormData] = useState({
    // --- Step 1: 14 Important Points ---
    fullName: "", mobileNumber: "", whatsappNumber: "",
    state: "", city: "", district: "",
    experience: "", specializations: [], languages: [],
    idProof: null, profilePhoto: null,
    serviceArea: "", samagriArrangement: "",
    bankUpiDetails: "", samagriExperience: "",
    travelAvailability: "", liveEventExperience: [],

    // --- Step 2: Verification & Media (Optional) ---
    introVideo: null, pujaPhotos: [], pujaVideoClips: [],
    traditionalDress: "", audioClarity: "", mediaPermission: "",
    alternateNumber: "", emailId: "", dob: "", gender: "",
    currentAddress: "", permanentAddress: "", pincode: "",
    latitude: 0, longitude: 0, mapAddress: "",
    aadharNumber: "", panCard: "", trainingGurukul: "",
    basicPujaCharges: "", akhandPathCharges: "", perDayCharges: "", travelCharges: "",
    mantraLevel: "", timeDiscipline: "", dressCode: "", eventHandling: "",
    bhajanKirtan: false, astrology: false, vastu: false, havan: false, corporateExperience: false,
    availableCities: [], travelWillingness: "", maxDistance: "",
    availabilityType: "", availableDays: [], emergencyBooking: "",
    bankDetails: "", declaration: false
  })

  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState("")
  const [stepError, setStepError] = useState("")
  const [detectingLocation, setDetectingLocation] = useState(false)
  const [locationSuccess, setLocationSuccess] = useState("")

  // Location suggestions state
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const debounceRef = useRef(null)
  const suggestionsBoxRef = useRef(null)

  // Close suggestions dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (suggestionsBoxRef.current && !suggestionsBoxRef.current.contains(e.target)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // Fetch location suggestions as user types
  const fetchLocationSuggestions = useCallback(async (query) => {
    if (!query || query.trim().length < 2) {
      setSuggestions([])
      setShowSuggestions(false)
      return
    }

    setLoadingSuggestions(true)
    const trimmed = query.trim()

    try {
      // 1. Try Google Maps Places Autocomplete if available on window
      if (window.google?.maps?.places?.AutocompleteService) {
        const service = new window.google.maps.places.AutocompleteService()
        service.getPlacePredictions(
          {
            input: trimmed,
            componentRestrictions: { country: "in" },
          },
          (predictions, status) => {
            if (status === window.google.maps.places.PlacesServiceStatus.OK && predictions?.length > 0) {
              setSuggestions(
                predictions.map((p) => ({
                  placeId: p.place_id,
                  description: p.description,
                  mainText: p.structured_formatting?.main_text || p.description,
                  secondaryText: p.structured_formatting?.secondary_text || "",
                  source: "google",
                }))
              )
              setShowSuggestions(true)
              setLoadingSuggestions(false)
              return
            }
            // Fallback to OpenStreetMap Nominatim
            fallbackOsmSuggestions(trimmed)
          }
        )
      } else {
        // Fallback to OpenStreetMap Nominatim
        fallbackOsmSuggestions(trimmed)
      }
    } catch (_) {
      fallbackOsmSuggestions(trimmed)
    }
  }, [])

  const fallbackOsmSuggestions = async (trimmed) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          trimmed
        )}&countrycodes=in&addressdetails=1&limit=6`
      )
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        setSuggestions(
          data.map((item) => ({
            placeId: item.place_id,
            description: item.display_name,
            mainText: item.name || item.display_name.split(",")[0],
            secondaryText: item.display_name.split(",").slice(1).join(",").trim(),
            lat: parseFloat(item.lat),
            lon: parseFloat(item.lon),
            addressDetails: item.address,
            source: "osm",
          }))
        )
        setShowSuggestions(true)
      } else {
        setSuggestions([])
        setShowSuggestions(false)
      }
    } catch (e) {
      setSuggestions([])
      setShowSuggestions(false)
    } finally {
      setLoadingSuggestions(false)
    }
  }

  const handleAddressInputChange = (e) => {
    const val = e.target.value
    setFormData((prev) => ({ ...prev, currentAddress: val, mapAddress: val }))
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      fetchLocationSuggestions(val)
    }, 250)
  }

  const selectSuggestion = async (s) => {
    setShowSuggestions(false)
    setSuggestions([])

    let fullAddress = s.description
    let lat = s.lat || 0
    let lng = s.lon || 0
    let city = ""
    let state = ""
    let district = ""
    let pincode = ""

    // If Google source, get place details
    if (s.source === "google" && window.google?.maps?.places?.PlacesService) {
      try {
        const dummyNode = document.createElement("div")
        const service = new window.google.maps.places.PlacesService(dummyNode)
        service.getDetails({ placeId: s.placeId }, (details, status) => {
          if (status === window.google.maps.places.PlacesServiceStatus.OK && details) {
            fullAddress = details.formatted_address || fullAddress
            lat = details.geometry?.location?.lat() || lat
            lng = details.geometry?.location?.lng() || lng

            details.address_components?.forEach((comp) => {
              const types = comp.types || []
              if (types.includes("locality")) city = comp.long_name
              else if (types.includes("administrative_area_level_2")) district = comp.long_name
              else if (types.includes("administrative_area_level_1")) state = comp.long_name
              else if (types.includes("postal_code")) pincode = comp.long_name
            })

            setFormData((prev) => ({
              ...prev,
              currentAddress: fullAddress,
              mapAddress: fullAddress,
              latitude: lat,
              longitude: lng,
              city: city || prev.city,
              state: state || prev.state,
              district: district || city || prev.district,
              pincode: pincode || prev.pincode,
            }))
            setLocationSuccess(`स्थान चुना गया: ${fullAddress}`)
          }
        })
        return
      } catch (_) {}
    }

    // If OSM source
    if (s.addressDetails) {
      const addr = s.addressDetails
      city = addr.city || addr.town || addr.village || addr.suburb || addr.county || ""
      district = addr.state_district || addr.county || addr.city_district || ""
      state = addr.state || ""
      pincode = addr.postcode || ""
    }

    setFormData((prev) => ({
      ...prev,
      currentAddress: fullAddress,
      mapAddress: fullAddress,
      latitude: lat,
      longitude: lng,
      city: city || prev.city,
      state: state || prev.state,
      district: district || city || prev.district,
      pincode: pincode || prev.pincode,
    }))
    setLocationSuccess(`स्थान चुना गया: ${fullAddress}`)
  }

  const fetchCurrentLocation = () => {
    if (!navigator.geolocation) {
      setStepError("Geolocation is not supported by your browser.")
      return
    }

    setDetectingLocation(true)
    setStepError("")
    setLocationSuccess("")

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords
        try {
          const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
          let fullAddress = ""
          let city = ""
          let state = ""
          let district = ""
          let pincode = ""

          // Method 1: Try Google Maps Geocoding if API key exists
          if (apiKey) {
            try {
              const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${apiKey}`)
              const data = await res.json()
              if (data.status === "OK" && data.results && data.results.length > 0) {
                const result = data.results[0]
                fullAddress = result.formatted_address || ""

                result.address_components?.forEach((comp) => {
                  const types = comp.types || []
                  if (types.includes("locality")) city = comp.long_name
                  else if (types.includes("administrative_area_level_2")) district = comp.long_name
                  else if (types.includes("administrative_area_level_1")) state = comp.long_name
                  else if (types.includes("postal_code")) pincode = comp.long_name
                })
              }
            } catch (_) {}
          }

          // Method 2: OpenStreetMap Reverse Geocoding fallback
          if (!fullAddress || !city) {
            try {
              const osmRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`)
              const osmData = await osmRes.json()
              if (osmData && osmData.address) {
                const addr = osmData.address
                fullAddress = fullAddress || osmData.display_name || ""
                city = city || addr.city || addr.town || addr.village || addr.suburb || addr.county || ""
                district = district || addr.state_district || addr.county || addr.city_district || ""
                state = state || addr.state || ""
                pincode = pincode || addr.postcode || ""
              }
            } catch (_) {}
          }

          setFormData((prev) => ({
            ...prev,
            latitude,
            longitude,
            mapAddress: fullAddress || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
            currentAddress: fullAddress || prev.currentAddress,
            city: city || prev.city,
            state: state || prev.state,
            district: district || city || prev.district,
            pincode: pincode || prev.pincode,
          }))

          setLocationSuccess(
            fullAddress 
              ? `पता सफलतापूर्वक प्राप्त: ${fullAddress}`
              : `स्थान प्राप्त: ${city ? city + ", " : ""}${state ? state : "Location detected"}`
          )
        } catch (err) {
          console.error("Geocoding error:", err)
          setFormData((prev) => ({
            ...prev,
            latitude,
            longitude,
          }))
          setLocationSuccess("Location detect ho gaya hai.")
        } finally {
          setDetectingLocation(false)
        }
      },
      (error) => {
        setDetectingLocation(false)
        let msg = "Location access denied. Kripya browser me location permission allow karein."
        if (error.code === 2) msg = "Location information unavailable."
        else if (error.code === 3) msg = "Location request timed out."
        setStepError(msg)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleMultiSelect = (name, value) => {
    setFormData(prev => {
      const current = prev[name] || []
      return current.includes(value) ? { ...prev, [name]: current.filter(v => v !== value) } : { ...prev, [name]: [...current, value] }
    })
  }

  const handleFileChange = (e) => {
    const { name, files } = e.target
    if (name === 'pujaPhotos' || name === 'pujaVideoClips') {
      setFormData(prev => ({ ...prev, [name]: Array.from(files) }))
    } else {
      setFormData(prev => ({ ...prev, [name]: files[0] }))
    }
  }

  const validateStep = (s) => {
    setStepError("")
    if (s === 1) {
      const points = [
        ['fullName', '1. Full Name'], ['mobileNumber', '2. Mobile Number'],
        ['currentAddress', 'Full Address (पूरा पता)'],
        ['experience', '4. Experience'], ['idProof', '7. ID Proof'],
        ['profilePhoto', '8. Photo Upload'], ['serviceArea', '9. Service Area'],
        ['samagriArrangement', '10. Samagri Arrangement'],
        ['samagriExperience', '12. Samagri Experience'], ['travelAvailability', '13. Travel Availability'],
        ['dob', 'Date of Birth'], ['gender', 'Gender']
      ]
      for (const [key, label] of points) {
        if (!formData[key]) { setStepError(`${label.toUpperCase()} is required.`); return false }
      }
      if (formData.specializations.length === 0) { setStepError("5. SPECIALIZATION IS REQUIRED."); return false }
      if (formData.languages.length === 0) { setStepError("6. LANGUAGES IS REQUIRED."); return false }
      if (formData.liveEventExperience.length === 0) { setStepError("14. LIVE EVENT EXPERIENCE IS REQUIRED."); return false }
    }
    return true
  }

  const nextStep = () => {
    if (validateStep(step)) { setStep(prev => prev + 1); formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  const prevStep = () => { setStep(prev => Math.max(prev - 1, 1)); formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (step === 1) { nextStep(); return }
    if (!formData.declaration) { setStepError(t("common.accept_declaration", { defaultValue: "Please accept the declaration." })); return }
    setLoading(true); setApiError("")
    try {
      const fd = new FormData()
      Object.entries(formData).forEach(([k, v]) => {
        if (Array.isArray(v)) {
          if (v.length > 0 && v[0] instanceof File) v.forEach(file => fd.append(k, file))
          else fd.append(k, JSON.stringify(v))
        } else if (v instanceof File) fd.append(k, v)
        else if (v !== null && v !== undefined) fd.append(k, v)
      })
      await api.post('/pandits', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 90000,
      })
      setSubmitted(true)
      setTimeout(() => navigate("/"), 4000)
    } catch (err) {
      if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        setApiError(t("common.timeout_error", { defaultValue: "Server se connect hone me time lag raha hai. Please dobara try karein." }))
      } else if (!err.response) {
        setApiError(t("common.network_error", { defaultValue: "Network error. Internet connection check karein aur dobara try karein." }))
      } else {
        setApiError(err?.response?.data?.message || t("common.registration_failed", { defaultValue: "Registration failed. Please try again." }))
      }
    } finally {
      setLoading(false)
    }
  }

  const renderStepIndicator = () => (
    <div className="flex items-center justify-between max-w-2xl mx-auto mb-12">
      {[1, 2].map((i) => (
        <div key={i} className="flex items-center flex-1 last:flex-none">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-black transition-all duration-500 shadow-lg ${step >= i ? "bg-[#e8621a] text-white ring-4 ring-[#e8621a]/20" : "bg-white text-gray-300 border border-gray-100"}`}>
            {step > i ? <CheckCircle2 size={18} /> : i}
          </div>
          {i < 2 && <div className={`flex-1 h-1 mx-2 rounded-full transition-all duration-700 ${step > i ? "bg-[#e8621a]" : "bg-gray-100"}`} />}
        </div>
      ))}
    </div>
  )

  const SectionHeader = ({ icon: Icon, title, step: s }) => (
    <div className="flex items-center gap-4 mb-8 pb-3 border-b border-gray-100">
      <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#e8621a] to-[#f5a020] text-white flex items-center justify-center shadow-lg shadow-[#e8621a]/20">
        <Icon size={24} />
      </div>
      <div>
        <span className="text-[10px] font-black text-[#e8621a] uppercase tracking-[0.2em]">{t("register.step_x_of_y", { step: s, total: 2 })}</span>
        <h3 className="font-black text-gray-800 text-xl uppercase tracking-tight">{title}</h3>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen w-full relative bg-[#fffcf9]">
      <div className="fixed inset-0 z-0">
        <img src={regBg} alt="bg" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-white/85 backdrop-blur-[2px]" />
        <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-orange-50/20" />
      </div>

      <div className="relative z-10 pt-24 sm:pt-32">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-24">
          
          {/* Welcome Info Section */}
          <div 
            onClick={scrollToForm}
            className="bg-white/40 backdrop-blur-md rounded-[2.5rem] border border-white/60 shadow-2xl p-8 md:p-12 mb-12 text-center animate-in fade-in slide-in-from-top-10 duration-1000 cursor-pointer hover:bg-white/50 transition-colors group"
          >
             <div className="max-w-3xl mx-auto">
                <span className="text-3xl mb-4 block group-hover:scale-110 transition-transform">🙏</span>
                <h2 className="text-2xl md:text-3xl font-black text-[#b2371f] mb-4 leading-tight">
                  {t("register.greeting")}
                </h2>
                <p className="text-lg font-bold text-[#e8621a] mb-6">
                  {t("register.grow_online")}
                </p>
                <p className="text-gray-600 font-medium mb-8 leading-relaxed">
                  {t("register.get_yajman")}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left mb-10">
                   {(t("register.pujas_list", { returnObjects: true }) || []).map((item, idx) => (
                      <div key={idx} className="flex items-center gap-3 bg-white/60 rounded-xl p-3 border border-orange-100/50 group-hover:border-orange-200 transition-colors">
                         <div className="w-6 h-6 rounded-full bg-green-500/10 text-green-600 flex items-center justify-center shrink-0">
                            <CheckCircle2 size={14} />
                         </div>
                         <span className="text-sm font-bold text-gray-700">{item}</span>
                      </div>
                   ))}
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-orange-200 to-transparent my-10 opacity-50" />

                <div className="space-y-6">
                   <p className="text-lg font-black text-gray-800 tracking-tight">{t("register.greeting_en")}</p>
                   <p className="text-gray-600 font-medium leading-relaxed">
                      {t("register.grow_online_en")}<br />
                      {t("register.get_yajman_en")}
                   </p>
                   <p className="bg-orange-50 text-[#e8621a] font-black text-xs px-6 py-3 rounded-full inline-block uppercase tracking-widest border border-orange-100">
                      {t("register.after_verification")}
                   </p>
                   <div className="flex flex-col items-center gap-2 pt-4">
                      <span className="text-2xl animate-bounce">👇</span>
                      <p className="text-sm font-bold text-gray-500 uppercase tracking-widest group-hover:text-[#e8621a] transition-colors">{t("register.click_to_complete")}</p>
                   </div>
                </div>
             </div>
          </div>

          <div ref={formSectionRef} className="text-center mb-10 pt-10">
            <span className="inline-flex items-center gap-2 bg-[#e8621a]/10 text-[#e8621a] text-xs font-black px-5 py-2 rounded-full mb-4 uppercase tracking-widest border border-[#e8621a]/20">
              <Sparkles size={14} /> {t("register.form_title")}
            </span>
            <h1 className="text-4xl sm:text-6xl font-black mb-6 text-[#b2371f] tracking-tight">{t("register.reg_title")}</h1>
          </div>

          {renderStepIndicator()}

          {submitted ? (
            <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl p-16 text-center max-w-2xl mx-auto border border-white/50 animate-in zoom-in duration-500">
              <div className="w-24 h-24 bg-[#e8621a] rounded-full flex items-center justify-center mx-auto mb-8 text-white shadow-2xl shadow-[#e8621a]/30">
                <CheckCircle2 size={56} />
              </div>
              <h2 className="text-3xl font-black text-gray-900 mb-4 tracking-tight">{t("register.reg_submitted")}</h2>
              <p className="text-gray-500 font-medium leading-relaxed">{t("register.submitted_desc")}</p>
            </div>
          ) : (
            <div className="bg-white/70 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/60 overflow-hidden">
              <form onSubmit={handleSubmit} noValidate className="p-8 sm:p-12">
                
                {step === 1 && (
                  <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                    <SectionHeader icon={FaUser} title={t("register.important_details")} step={1} />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                      <div className="group"><label className={labelCls}>{t("register.points.name")}<RequiredStar /></label><input required name="fullName" value={formData.fullName} onChange={handleInputChange} className={inputCls} placeholder="Name" /></div>
                      <div className="group"><label className={labelCls}>{t("register.points.mobile")}<RequiredStar /></label><input required name="mobileNumber" value={formData.mobileNumber} onChange={handleInputChange} className={inputCls} placeholder="10 Digit" /></div>
                      <div className="group"><label className={labelCls}>{t("register.points.whatsapp")}</label><input name="whatsappNumber" value={formData.whatsappNumber} onChange={handleInputChange} className={inputCls} placeholder="Optional" /></div>
                      {/* 📍 Use Current Location Button & Auto-Fill Section */}
                      <div className="md:col-span-2 bg-gradient-to-r from-orange-50/80 via-white to-orange-50/80 p-5 rounded-2xl border border-orange-200/70 shadow-sm">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#e8621a]/10 text-[#e8621a] flex items-center justify-center shrink-0">
                              <MapPin size={22} />
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-gray-800">Use Current Location (GPS)</h4>
                              <p className="text-xs text-gray-500">Ek click me apna Full Address auto-fetch karein</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={fetchCurrentLocation}
                            disabled={detectingLocation}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#e8621a] hover:bg-[#d45514] text-white px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-[#e8621a]/20 disabled:opacity-60 cursor-pointer"
                          >
                            {detectingLocation ? (
                              <>
                                <Loader2 size={16} className="animate-spin" />
                                Detecting Location...
                              </>
                            ) : (
                              <>
                                <MapPin size={16} />
                                Detect Location
                              </>
                            )}
                          </button>
                        </div>

                        {locationSuccess && (
                          <div className="mt-3 bg-green-50 text-green-700 p-2.5 rounded-lg text-xs font-bold flex items-center gap-2 border border-green-200 animate-in fade-in duration-300">
                            <CheckCircle2 size={16} className="text-green-600 shrink-0" />
                            <span>{locationSuccess}</span>
                          </div>
                        )}
                      </div>

                      <div className="md:col-span-2 group relative" ref={suggestionsBoxRef}>
                        <label className={labelCls}>
                          Full Address (पूरा पता)<RequiredStar />
                          {formData.currentAddress && <span className="ml-2 text-[10px] text-green-600 font-bold bg-green-100/70 px-2.5 py-0.5 rounded-full">✓ Selected</span>}
                        </label>
                        <div className="relative">
                          <input
                            required
                            name="currentAddress"
                            value={formData.currentAddress}
                            onChange={handleAddressInputChange}
                            onFocus={() => {
                              if (suggestions.length > 0) setShowSuggestions(true);
                            }}
                            className={`${inputCls} pr-10 ${formData.currentAddress ? 'border-[#e8621a] ring-2 ring-[#e8621a]/20 bg-orange-50/20' : ''}`}
                            placeholder="Type to search or enter address (e.g. Aliganj, Lucknow, Uttar Pradesh)..."
                            autoComplete="off"
                          />
                          {loadingSuggestions && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                              <Loader2 size={18} className="animate-spin text-[#e8621a]" />
                            </div>
                          )}
                        </div>

                        {/* Suggestions Dropdown */}
                        {showSuggestions && suggestions.length > 0 && (
                          <div className="absolute left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto bg-white border border-gray-200 rounded-xl shadow-xl divide-y divide-gray-100">
                            {suggestions.map((s, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => selectSuggestion(s)}
                                className="w-full text-left px-4 py-3 hover:bg-orange-50/70 transition-colors flex items-start gap-3 group/item cursor-pointer"
                              >
                                <MapPin size={18} className="text-gray-400 group-hover/item:text-[#e8621a] shrink-0 mt-0.5" />
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-semibold text-gray-800 truncate group-hover/item:text-[#e8621a]">
                                    {s.mainText || s.description}
                                  </div>
                                  {s.secondaryText && (
                                    <div className="text-xs text-gray-500 truncate">
                                      {s.secondaryText}
                                    </div>
                                  )}
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="group"><label className={labelCls}>{t("register.dob")}<RequiredStar /></label><input required name="dob" type="date" value={formData.dob} onChange={handleInputChange} className={inputCls} /></div>
                      <div className="group"><label className={labelCls}>{t("register.gender")}<RequiredStar /></label><select required name="gender" value={formData.gender} onChange={handleInputChange} className={inputCls}><option value="">Select</option><option value="Male">Male</option><option value="Female">Female</option></select></div>
                      <div className="group"><label className={labelCls}>{t("register.points.experience")}<RequiredStar /></label>
                        <select required name="experience" value={formData.experience} onChange={handleInputChange} className={inputCls}>
                          <option value="">Select</option><option value="1–3 Years">1–3 Years</option><option value="3–7 Years">3–7 Years</option><option value="7+ Years">7+ Years</option>
                        </select>
                      </div>
                      <div className="md:col-span-2 group"><label className={labelCls}>{t("register.points.specialization")}<RequiredStar /></label>
                        <div className="flex flex-wrap gap-2">
                          {["Grih Pravesh", "Vivah", "Satyanarayan Katha", "Rudrabhishek", "Sunderkand", "Jagran", "Bhagwat Katha", "Anushthan", "Sanskar"].map(s => (
                            <button key={s} type="button" onClick={() => handleMultiSelect('specializations', s)}
                              className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${formData.specializations.includes(s) ? "bg-[#e8621a] text-white border-[#e8621a]" : "bg-white text-gray-500 border-gray-200 hover:border-[#e8621a]"}`}>{s}</button>
                          ))}
                        </div>
                      </div>
                      <div className="md:col-span-2 group"><label className={labelCls}>{t("register.points.languages")}<RequiredStar /></label>
                        <div className="flex flex-wrap gap-2">
                          {["Hindi", "Sanskrit", "English", "Others"].map(l => (
                            <button key={l} type="button" onClick={() => handleMultiSelect('languages', l)}
                              className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${formData.languages.includes(l) ? "bg-gray-800 text-white border-gray-800" : "bg-white text-gray-400 border-gray-100 hover:border-[#e8621a]"}`}>{l}</button>
                          ))}
                        </div>
                      </div>
                      <div className="group">
                        <label className={labelCls}>{t("register.points.id_proof")}<RequiredStar /></label>
                        <input type="file" required name="idProof" onChange={handleFileChange} className={inputCls} accept="image/*" />
                        <FilePreview file={formData.idProof} onRemove={() => setFormData(prev => ({ ...prev, idProof: null }))} />
                      </div>
                      <div className="group">
                        <label className={labelCls}>{t("register.points.photo")}<RequiredStar /></label>
                        <input type="file" required name="profilePhoto" onChange={handleFileChange} className={inputCls} accept="image/*" />
                        <FilePreview file={formData.profilePhoto} onRemove={() => setFormData(prev => ({ ...prev, profilePhoto: null }))} />
                      </div>
                      <div className="group"><label className={labelCls}>{t("register.points.service_area")}<RequiredStar /></label>
                        <select required name="serviceArea" value={formData.serviceArea} onChange={handleInputChange} className={inputCls}>
                          <option value="">Select</option><option value="Within 10 km">Within 10 km</option><option value="Entire City">Entire City</option><option value="Nearby Districts">Nearby Districts</option>
                        </select>
                      </div>
                      <div className="group"><label className={labelCls}>{t("register.points.samagri")}<RequiredStar /></label>
                        <select required name="samagriArrangement" value={formData.samagriArrangement} onChange={handleInputChange} className={inputCls}>
                          <option value="">Select Option</option><option value="Yes">Yes</option><option value="No">No</option>
                        </select>
                      </div>
                      <div className="md:col-span-2 group"><label className={labelCls}>{t("register.points.bank_upi")}</label><input name="bankUpiDetails" value={formData.bankUpiDetails} onChange={handleInputChange} className={inputCls} placeholder="UPI ID" /></div>
                      <div className="group"><label className={labelCls}>{t("register.points.puja_kit")}<RequiredStar /></label>
                        <select required name="samagriExperience" value={formData.samagriExperience} onChange={handleInputChange} className={inputCls}>
                          <option value="">Select Option</option><option value="Basic Setup">Basic Setup</option><option value="Full Setup">Full Setup</option><option value="No">No</option>
                        </select>
                      </div>
                      <div className="group"><label className={labelCls}>{t("register.points.travel")}<RequiredStar /></label>
                        <select required name="travelAvailability" value={formData.travelAvailability} onChange={handleInputChange} className={inputCls}>
                          <option value="">Select Option</option><option value="Only Local Area">Only Local Area</option><option value="Entire District">Entire District</option><option value="Other States Also">Other States Also</option>
                        </select>
                      </div>
                      <div className="md:col-span-2 group"><label className={labelCls}>{t("register.points.live_event")}<RequiredStar /></label>
                        <div className="flex flex-wrap gap-2">
                          {["Jagran", "Bhagwat Katha", "Corporate Puja", "Mandir Event"].map(e => (
                             <button key={e} type="button" onClick={() => handleMultiSelect('liveEventExperience', e)}
                               className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${formData.liveEventExperience.includes(e) ? "bg-[#e8621a] text-white border-[#e8621a]" : "bg-white text-gray-500 border-gray-200 hover:border-[#e8621a]"}`}>{e}</button>
                          ))}
                        </div>
                      </div>
                    </div>
                    {stepError && <div className="mt-6 bg-orange-50 text-orange-600 p-3 rounded-lg text-xs font-bold uppercase tracking-wider">⚠️ {stepError}</div>}
                    <div className="pt-10 mt-10 border-t border-gray-100 flex gap-4">
                      <button type="button" onClick={nextStep} className="w-full bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white py-4 rounded-lg font-black text-xs uppercase tracking-widest shadow-xl shadow-[#e8621a]/20">{t("register.continue_step_2")}</button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                    <SectionHeader icon={Upload} title={t("register.media_upload")} step={2} />
                    
                    <div className="bg-[#e8621a]/5 p-6 rounded-xl border border-[#e8621a]/20 mb-8">
                       <p className="text-sm font-bold text-[#e8621a] mb-2 italic">Namaskar Pandit Ji,</p>
                       <p className="text-xs text-gray-600 leading-relaxed font-medium">Aapka prarambhik registration safalta purvak select ho gaya hai. Kripya niche diye gaye Verification & Media Upload ko complete karein taki aapki profile Puja Path Sanskar App me live ki ja sake.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                      <div className="group">
                        <label className={labelCls}>{t("register.intro_video")}</label>
                        <p className="text-[9px] text-gray-400 mb-2">{t("register.intro_desc")}</p>
                        <input type="file" name="introVideo" onChange={handleFileChange} className={inputCls} accept="video/*" />
                        <FilePreview file={formData.introVideo} type="video" onRemove={() => setFormData(prev => ({ ...prev, introVideo: null }))} />
                      </div>
                      <div className="group">
                        <label className={labelCls}>{t("register.puja_photos")}</label>
                        <p className="text-[9px] text-gray-400 mb-2">{t("register.photos_desc")}</p>
                        <input type="file" multiple name="pujaPhotos" onChange={handleFileChange} className={inputCls} accept="image/*" />
                        <div className="flex flex-wrap gap-2 mt-2">
                          {formData.pujaPhotos.map((f, i) => (
                            <div key={i} className="w-20 h-20 relative group">
                              <img src={URL.createObjectURL(f)} className="w-full h-full object-cover rounded-lg border border-orange-100" />
                              <button type="button" onClick={() => setFormData(prev => ({ ...prev, pujaPhotos: prev.pujaPhotos.filter((_, idx) => idx !== i) }))}
                                className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center text-[8px]">✕</button>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="group">
                        <label className={labelCls}>{t("register.puja_videos")}</label>
                        <p className="text-[9px] text-gray-400 mb-2">{t("register.videos_desc")}</p>
                        <input type="file" multiple name="pujaVideoClips" onChange={handleFileChange} className={inputCls} accept="video/*" />
                        <div className="flex flex-wrap gap-2 mt-2">
                          {formData.pujaVideoClips.map((f, i) => (
                            <div key={i} className="w-20 h-20 relative group bg-black rounded-lg flex items-center justify-center">
                              <video src={URL.createObjectURL(f)} className="w-full h-full object-cover rounded-lg" />
                              <button type="button" onClick={() => setFormData(prev => ({ ...prev, pujaVideoClips: prev.pujaVideoClips.filter((_, idx) => idx !== i) }))}
                                className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center text-[8px]">✕</button>
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      <div className="group"><label className={labelCls}>{t("register.traditional_dress")}</label>
                        <select name="traditionalDress" value={formData.traditionalDress} onChange={handleInputChange} className={inputCls}>
                          <option value="">Select Option</option><option value="Yes">Yes</option><option value="Sometimes">Sometimes</option><option value="No">No</option>
                        </select>
                      </div>
                      <div className="group"><label className={labelCls}>{t("register.audio_clarity")}</label>
                        <select name="audioClarity" value={formData.audioClarity} onChange={handleInputChange} className={inputCls}>
                          <option value="">Select Option</option><option value="Yes">Yes</option><option value="Average">Average</option><option value="Professional Level">Professional Level</option>
                        </select>
                      </div>
                      <div className="md:col-span-2 group">
                        <label className={labelCls}>{t("register.media_permission")}</label>
                        <p className="text-xs text-gray-600 mb-3 font-medium">{t("register.media_permission_desc")}</p>
                        <div className="flex gap-6">
                          {["Yes", "No"].map(opt => (
                            <label key={opt} className="flex items-center gap-2 cursor-pointer">
                              <input type="radio" name="mediaPermission" value={opt} checked={formData.mediaPermission === opt} onChange={handleInputChange} className="w-4 h-4 text-[#e8621a]" />
                              <span className="text-sm font-bold text-gray-700">{opt}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="md:col-span-2 h-px bg-gray-100 my-4" />
                      
                      <div className="group"><label className={labelCls}>{t("register.alt_number")}</label><input name="alternateNumber" value={formData.alternateNumber} onChange={handleInputChange} className={inputCls} /></div>
                      <div className="group"><label className={labelCls}>{t("register.email")}</label><input name="emailId" type="email" value={formData.emailId} onChange={handleInputChange} className={inputCls} /></div>
                      
                      <div className="md:col-span-2 group">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input type="checkbox" name="declaration" checked={formData.declaration} onChange={handleInputChange} className="mt-1 w-5 h-5 rounded border-gray-300 text-[#e8621a]" />
                          <span className="text-xs text-gray-600 font-medium leading-relaxed">{t("register.declaration_text")}<RequiredStar /></span>
                        </label>
                      </div>
                    </div>
                    {stepError && <div className="mt-6 bg-orange-50 text-orange-600 p-3 rounded-lg text-xs font-bold uppercase tracking-wider">⚠️ {stepError}</div>}
                    {apiError && <div className="mt-4 bg-red-50 text-red-600 p-3 rounded-lg text-xs font-bold">❌ {apiError}</div>}
                    <div className="pt-10 mt-10 border-t border-gray-100 flex gap-4">
                      <button type="button" onClick={prevStep} className="flex-1 bg-white border border-gray-200 text-gray-700 py-4 rounded-lg font-black text-xs uppercase tracking-widest shadow-sm">{t("register.back")}</button>
                      <button type="submit" disabled={loading} className="flex-[2] bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white py-4 rounded-lg font-black text-xs uppercase tracking-widest shadow-xl disabled:opacity-70">
                        {loading ? (
                          <span className="flex items-center justify-center gap-2">
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
                            {t("register.submitting_wait")}
                          </span>
                        ) : t("register.complete_reg")}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            </div>
          )}

          <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-8 text-center opacity-60">
            {[ { icon: <FiShield />, text: t("common.verified_id", { defaultValue: "Verified Identity" }) }, { icon: <FiClock />, text: t("common.flexible_hours", { defaultValue: "Flexible Hours" }) }, { icon: <FiGlobe />, text: t("common.pan_india", { defaultValue: "Pan-India Reach" }) }, { icon: <FiLock />, text: t("common.secure_payments", { defaultValue: "Secure Payments" }) } ].map((item, i) => (
              <div key={i} className="flex flex-col items-center gap-3 text-gray-500"> {item.icon} <span className="text-[10px] font-black uppercase tracking-widest">{item.text}</span> </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Register
