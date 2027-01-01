import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { FiX, FiCheckCircle, FiTag, FiCalendar, FiClock, FiMapPin, FiPhoneCall, FiPhoneOff } from "react-icons/fi"
import api from "../../api/axiosInstance"
import { useLogin } from "../../context/LoginContext"
import WebAuthForm from "./WebAuthForm"

const TIME_SLOTS = [
  "Morning (6:00 AM - 10:00 AM)",
  "Afternoon (12:00 PM - 4:00 PM)",
  "Evening (5:00 PM - 8:00 PM)",
]

export default function WebBookingModal({ pandit = null, puja = null, onClose }) {
  const { user, isLoggedIn } = useLogin()

  // Data state
  const [pujasList, setPujasList] = useState([])
  const [panditsList, setPanditsList] = useState([])
  const [offers, setOffers] = useState([])
  const [loadingData, setLoadingData] = useState(true)

  // Booking form state
  const [selectedSpec, setSelectedSpec] = useState("")
  const [specDropdownOpen, setSpecDropdownOpen] = useState(false)
  const [specSearch, setSpecSearch] = useState("")
  const specDropdownRef = useRef(null)
  const [selectedPujaId, setSelectedPujaId] = useState(puja?._id || "")
  const [selectedPanditId, setSelectedPanditId] = useState(pandit?._id || "")
  const [bookingDate, setBookingDate] = useState(() => {
    const d = new Date(Date.now() + 86400000)
    return d.toISOString().slice(0, 10)
  })
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0])
  const [address, setAddress] = useState("")
  const [samagriOption, setSamagriOption] = useState("None")
  const [paymentType, setPaymentType] = useState("advance")
  const [specialInstructions, setSpecialInstructions] = useState("")

  // Offer state
  const [promoCode, setPromoCode] = useState("")
  const [appliedOffer, setAppliedOffer] = useState(null)
  const [offerMsg, setOfferMsg] = useState("")
  const [offerOk, setOfferOk] = useState(false)
  const [applyingOffer, setApplyingOffer] = useState(false)

  // Payment / Confirmation state
  const [submitting, setSubmitting] = useState(false)
  const [bookingError, setBookingError] = useState("")
  const [confirmedBooking, setConfirmedBooking] = useState(null)
  const [userPhone, setUserPhone] = useState(user?.mobile || "")
  const [callLoading, setCallLoading] = useState(false)
  const [callActive, setCallActive] = useState(false)
  const [callInfo, setCallInfo] = useState(null)
  const [callError, setCallError] = useState("")

  useEffect(() => {
    const onOutside = (e) => {
      if (specDropdownRef.current && !specDropdownRef.current.contains(e.target)) {
        setSpecDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", onOutside)
    return () => document.removeEventListener("mousedown", onOutside)
  }, [])

  useEffect(() => {
    const load = async () => {
      setLoadingData(true)
      try {
        const [pRes, oRes, panRes] = await Promise.all([
          api.get("/pujas?activeOnly=true").catch(() => ({ data: [] })),
          api.get("/offers?offerFor=pandit").catch(() => ({ data: { offers: [] } })),
          puja?._id
            ? api.get(`/pandits/active?pujaId=${puja._id}`).catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
        ])
        const activePujas = Array.isArray(pRes.data) ? pRes.data.filter((x) => x.isActive !== false) : []
        setPujasList(activePujas)
        const offerArr = Array.isArray(oRes.data?.offers)
          ? oRes.data.offers.filter((o) => o.offerFor !== "astrologer")
          : []
        setOffers(offerArr)
        if (puja?._id) {
          let pList = Array.isArray(panRes.data) ? panRes.data : []
          if (pList.length === 0) {
            const allPan = await api.get("/pandits/active").catch(() => ({ data: [] }))
            pList = Array.isArray(allPan.data) ? allPan.data : []
          }
          setPanditsList(pList)
          if (pList.length > 0) setSelectedPanditId(pList[0]._id)
        }
      } finally {
        setLoadingData(false)
      }
    }
    load()
  }, [puja?._id])

  // Specializations for Pandit flow
  const panditSpecs = useMemo(() => {
    if (!pandit) return []
    if (Array.isArray(pandit.specializations) && pandit.specializations.length > 0) {
      return pandit.specializations
    }
    return Array.from(new Set(pujasList.map((p) => p.pujaType).filter(Boolean)))
  }, [pandit, pujasList])

  useEffect(() => {
    if (pandit && !selectedSpec && panditSpecs.length > 0) {
      setSelectedSpec(panditSpecs[0])
    }
  }, [pandit, panditSpecs, selectedSpec])

  // Pujas available for selected Specialization (Pandit flow)
  const availablePujasForPandit = useMemo(() => {
    if (!pandit) return pujasList
    const specLower = selectedSpec.toLowerCase().trim()

    // If pandit has custom selectedPujas
    if (Array.isArray(pandit.selectedPujas) && pandit.selectedPujas.length > 0) {
      const mapped = pandit.selectedPujas
        .filter((sp) => sp?.puja && sp.puja.isActive !== false)
        .map((sp) => ({
          _id: sp.puja._id,
          pujaName: sp.puja.pujaName,
          pujaType: sp.puja.pujaType || "",
          basePrice: sp.price > 0 ? sp.price : Number(sp.puja.basePrice || 0),
        }))
      if (!specLower || specLower === "all" || specLower === "all puja") return mapped
      return mapped.filter((p) => {
        const pt = p.pujaType.toLowerCase().trim()
        return pt === specLower || pt.includes(specLower) || specLower.includes(pt)
      })
    }

    if (!specLower || specLower === "all" || specLower === "all puja") return pujasList
    return pujasList.filter((p) => {
      const pt = (p.pujaType || "").toLowerCase().trim()
      return pt === specLower || pt.includes(specLower) || specLower.includes(pt)
    })
  }, [pandit, selectedSpec, pujasList])

  useEffect(() => {
    if (pandit && availablePujasForPandit.length > 0) {
      if (!availablePujasForPandit.some((p) => p._id === selectedPujaId)) {
        setSelectedPujaId(availablePujasForPandit[0]._id)
      }
    }
  }, [pandit, availablePujasForPandit, selectedPujaId])

  const selectedPujaObj = useMemo(() => {
    if (puja) return puja
    return availablePujasForPandit.find((p) => p._id === selectedPujaId) || null
  }, [puja, availablePujasForPandit, selectedPujaId])

  const baseAmount = useMemo(() => {
    let amt = Number(selectedPujaObj?.basePrice || 0)
    if (puja && selectedPanditId) {
      const pan = panditsList.find((x) => x._id === selectedPanditId)
      const match = pan?.selectedPujas?.find((sp) => (sp.puja?._id || sp.puja) === puja._id)
      if (match && Number(match.price) > 0) amt = Number(match.price)
    }
    if (amt <= 0) amt = 1100
    if (samagriOption === "Extra") amt += 501
    return amt
  }, [selectedPujaObj, puja, selectedPanditId, panditsList, samagriOption])

  const discountAmount = appliedOffer?.discountAmount || 0
  const finalAmount = Math.max(1, baseAmount - discountAmount)
  const payableAmount = paymentType === "full" ? finalAmount : Math.round(finalAmount * 0.25)

  // Clear applied offer if baseAmount or puja changes
  useEffect(() => {
    setAppliedOffer(null)
    setOfferMsg("")
  }, [selectedPujaId, samagriOption])

  const handleApplyOffer = async ({ offerId, code } = {}) => {
    if (!selectedPujaId) {
      setOfferOk(false)
      setOfferMsg("Please select a Puja first.")
      return
    }
    setApplyingOffer(true)
    setOfferMsg("")
    try {
      const res = await api.post("/offers/apply", {
        ...(offerId ? { offerId } : {}),
        ...(code ? { code: code.trim().toUpperCase() } : {}),
        pujaId: selectedPujaId,
        amount: baseAmount,
      })
      if (res.data?.success && res.data?.offer) {
        setAppliedOffer(res.data.offer)
        if (res.data.offer.code) setPromoCode(res.data.offer.code)
        setOfferOk(true)
        setOfferMsg(res.data.message || "Offer applied!")
      } else {
        setAppliedOffer(null)
        setOfferOk(false)
        setOfferMsg(res.data?.message || "Could not apply offer.")
      }
    } catch (err) {
      setAppliedOffer(null)
      setOfferOk(false)
      setOfferMsg(err.response?.data?.message || "Could not apply offer.")
    } finally {
      setApplyingOffer(false)
    }
  }

  const handleBookAndPay = async (e) => {
    e.preventDefault()
    setBookingError("")
    if (!selectedPujaId || !selectedPanditId || !bookingDate || !address.trim()) {
      setBookingError("Please select Puja, Pandit, Date, and enter full Address.")
      return
    }
    if (!window.Razorpay) {
      setBookingError("Razorpay checkout failed to load. Please refresh the page.")
      return
    }

    setSubmitting(true)
    try {
      const orderRes = await api.post("/payment/create-booking", {
        pujaId: selectedPujaId,
        panditId: selectedPanditId,
        bookingDate,
        timeSlot,
        samagriOption,
        address: address.trim(),
        amount: baseAmount,
        specialInstructions: specialInstructions.trim(),
        paymentType,
        ...(appliedOffer?._id ? { offerId: appliedOffer._id } : {}),
      })

      const payment = orderRes.data?.payment
      if (!orderRes.data?.success || !payment?.razorpayOrderId) {
        setBookingError(orderRes.data?.message || "Failed to create payment order.")
        setSubmitting(false)
        return
      }

      const options = {
        key: payment.key,
        amount: payment.razorpayAmountPaise || payment.payableAmount * 100,
        currency: "INR",
        name: "PujaPath Sanskar",
        description: `${selectedPujaObj?.pujaName || "Puja"} (${paymentType === "full" ? "Full" : "25% Advance"})`,
        order_id: payment.razorpayOrderId,
        prefill: {
          name: user?.name || user?.fullName || "",
          contact: user?.mobile || "",
          email: user?.email || "",
        },
        config: {
          display: {
            blocks: {
              upi_id: {
                name: "UPI ID / Number",
                instruments: [
                  { method: "upi", flows: ["collect"] },
                ],
              },
              upi_qr: {
                name: "UPI QR",
                instruments: [
                  { method: "upi", flows: ["qr"] },
                ],
              },
            },
            sequence: ["block.upi_id", "block.upi_qr", "card", "netbanking", "wallet"],
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        theme: { color: "#e8621a" },
        handler: async (rzpRes) => {
          try {
            const verifyRes = await api.post("/payment/verify", {
              razorpayOrderId: rzpRes.razorpay_order_id,
              razorpayPaymentId: rzpRes.razorpay_payment_id,
              razorpaySignature: rzpRes.razorpay_signature,
            })
            if (verifyRes.data?.success) {
              setConfirmedBooking(verifyRes.data.booking || { amount: finalAmount })
            } else {
              setBookingError(verifyRes.data?.message || "Payment verification failed.")
            }
          } catch (err) {
            setBookingError(err.response?.data?.message || "Payment verification failed.")
          } finally {
            setSubmitting(false)
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      }

      const rzp = new window.Razorpay(options)
      rzp.on("payment.failed", (resp) => {
        setBookingError(resp.error?.description || "Payment failed.")
        setSubmitting(false)
      })
      rzp.open()
    } catch (err) {
      setBookingError(err.response?.data?.message || "Error initiating booking.")
      setSubmitting(false)
    }
  }

  return createPortal(
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4"
    >
      <div
        className="bg-white w-full rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        style={{ maxWidth: !isLoggedIn ? "440px" : "580px" }}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-lg font-bold">
              {confirmedBooking
                ? "Booking Confirmed!"
                : pandit
                ? `Book ${pandit.fullName || "Pandit Ji"}`
                : `Book ${puja?.pujaName || "Puja"}`}
            </h3>
            <p className="text-xs text-white/85">
              {isLoggedIn ? "Choose Seva, Offers & Pay securely via Razorpay" : "Sign in with Google to continue"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {confirmedBooking ? (
            <div className="text-center py-4 space-y-4">
              <FiCheckCircle className="mx-auto text-green-500" size={56} />
              <h4 className="text-xl font-bold text-gray-800">Puja Booking Confirmed!</h4>
              <p className="text-sm text-gray-600">
                Your payment was verified and your booking is confirmed for{" "}
                <span className="font-bold text-gray-800">{bookingDate}</span> ({timeSlot}).
              </p>
              <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 text-xs text-gray-700 space-y-1 text-left">
                <p><span className="font-bold">Puja:</span> {selectedPujaObj?.pujaName}</p>
                <p><span className="font-bold">Total Amount:</span> ₹{finalAmount}</p>
                <p><span className="font-bold">Paid Now:</span> ₹{payableAmount}</p>
              </div>

              {confirmedBooking._id && (
                <div className="bg-green-50/70 border border-green-200 rounded-2xl p-4 space-y-3 text-left">
                  <p className="text-xs font-bold text-green-800 flex items-center gap-1.5">
                    <FiPhoneCall size={14} /> Connect with Pandit via Call Masking
                  </p>
                  {!callActive && (
                    <input
                      type="tel"
                      maxLength={10}
                      value={userPhone}
                      onChange={(e) => setUserPhone(e.target.value.replace(/\D/g, ""))}
                      placeholder="Enter your 10-digit mobile number (No OTP needed)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:border-[#e8621a]"
                    />
                  )}
                  {callActive && callInfo && (
                    <div className="bg-white border border-orange-200 rounded-xl p-3 text-xs space-y-1">
                      <p className="font-bold text-[#e8621a]">Masked Call Initiated!</p>
                      <p className="text-gray-700">Please pick up the incoming call on your mobile.</p>
                      {callInfo.virtualNumber && (
                        <p className="text-gray-600">Virtual Number: <b>{callInfo.virtualNumber}</b></p>
                      )}
                    </div>
                  )}
                  {callError && <p className="text-xs text-red-600 font-semibold">{callError}</p>}
                  {callActive ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.post("/calls/hangup", {
                            callSid: callInfo?.callSid,
                            bookingId: confirmedBooking._id,
                          })
                        } catch (_) {}
                        setCallActive(false)
                        setCallInfo(null)
                      }}
                      className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <FiPhoneOff size={15} /> End Masked Call
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={callLoading}
                      onClick={async () => {
                        const clean = (userPhone || user?.mobile || "").replace(/\D/g, "")
                        if (clean.length !== 10) {
                          setCallError("Please enter a valid 10-digit mobile number.")
                          return
                        }
                        setCallError("")
                        setCallLoading(true)
                        try {
                          const res = await api.post("/calls/initiate", {
                            bookingId: confirmedBooking._id,
                            userPhoneOverride: clean,
                          })
                          if (res.data?.success) {
                            setCallActive(true)
                            setCallInfo(res.data)
                          } else {
                            setCallError(res.data?.message || "Failed to initiate masked call.")
                          }
                        } catch (err) {
                          setCallError(err.response?.data?.message || "Failed to initiate masked call.")
                        } finally {
                          setCallLoading(false)
                        }
                      }}
                      className="w-full py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                    >
                      <FiPhoneCall size={15} /> {callLoading ? "Connecting Masked Call..." : "Call Pandit (Masked)"}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white font-bold text-sm shadow-md cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : !isLoggedIn ? (
            <WebAuthForm />
          ) : loadingData ? (
            <div className="py-12 text-center text-sm text-gray-500">Loading booking options...</div>
          ) : (
            <form onSubmit={handleBookAndPay} className="space-y-4">
              {/* Specialization & Puja Selection (Pandit flow) or Pandit Selection (Puja flow) */}
              {pandit ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div ref={specDropdownRef} className="relative">
                    <label className="block text-xs font-bold text-gray-600 mb-1.5">1. Choose Specialization</label>
                    <button
                      type="button"
                      onClick={() => setSpecDropdownOpen((o) => !o)}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white text-left flex items-center justify-between focus:outline-none focus:border-[#e8621a]"
                    >
                      <span className={selectedSpec ? "text-gray-800 truncate pr-2" : "text-gray-400"}>
                        {selectedSpec || "Select Specialization"}
                      </span>
                      <span className="text-gray-400 text-xs">▾</span>
                    </button>
                    {specDropdownOpen && (
                      <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                        <div className="p-2 border-b border-gray-100">
                          <input
                            type="text"
                            value={specSearch}
                            onChange={(e) => setSpecSearch(e.target.value)}
                            placeholder="Search specialization..."
                            autoFocus
                            className="w-full px-2.5 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-[#e8621a]"
                          />
                        </div>
                        <div className="max-h-44 overflow-y-auto divide-y divide-gray-50">
                          {(() => {
                            const filteredSpecs = panditSpecs.filter((s) =>
                              s.toLowerCase().includes(specSearch.toLowerCase())
                            )
                            if (filteredSpecs.length === 0) {
                              return <div className="px-3 py-2 text-xs text-gray-400">No specialization found</div>
                            }
                            return filteredSpecs.map((s) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => {
                                  setSelectedSpec(s)
                                  setSpecDropdownOpen(false)
                                  setSpecSearch("")
                                }}
                                className={`w-full text-left px-3 py-2 text-xs hover:bg-orange-50 transition-colors ${
                                  selectedSpec === s ? "bg-orange-50 font-bold text-[#e8621a]" : "text-gray-700"
                                }`}
                              >
                                {s}
                              </button>
                            ))
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5">2. Choose Puja / Seva *</label>
                    <select
                      value={selectedPujaId}
                      onChange={(e) => setSelectedPujaId(e.target.value)}
                      required
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-[#e8621a]"
                    >
                      {availablePujasForPandit.length === 0 ? (
                        <option value="">No pujas available</option>
                      ) : (
                        availablePujasForPandit.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.pujaName} (₹{p.basePrice || 1100})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5">Choose Pandit Ji *</label>
                  <select
                    value={selectedPanditId}
                    onChange={(e) => setSelectedPanditId(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-[#e8621a]"
                  >
                    {panditsList.length === 0 ? (
                      <option value="">No pandits available</option>
                    ) : (
                      panditsList.map((pan) => (
                        <option key={pan._id} value={pan._id}>
                          {pan.fullName} — {pan.city || "India"}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {/* Date & Time Slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1">
                    <FiCalendar className="text-[#e8621a]" /> Date *
                  </label>
                  <input
                    type="date"
                    value={bookingDate}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setBookingDate(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1">
                    <FiClock className="text-[#e8621a]" /> Time Slot *
                  </label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-[#e8621a]"
                  >
                    {TIME_SLOTS.map((ts) => (
                      <option key={ts} value={ts}>{ts}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1">
                  <FiMapPin className="text-[#e8621a]" /> Full Address *
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  placeholder="House/Flat No, Area, Landmark, City, Pincode..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a] resize-none"
                />
              </div>

              {/* Samagri & Payment Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5">Samagri Arrangement</label>
                  <select
                    value={samagriOption}
                    onChange={(e) => setSamagriOption(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-[#e8621a]"
                  >
                    <option value="None">I will arrange (₹0)</option>
                    <option value="Extra">Pandit brings Samagri (+₹501)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5">Payment Option</label>
                  <select
                    value={paymentType}
                    onChange={(e) => setPaymentType(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-[#e8621a]"
                  >
                    <option value="advance">25% Advance (₹{Math.round(finalAmount * 0.25)})</option>
                    <option value="full">100% Full Payment (₹{finalAmount})</option>
                  </select>
                </div>
              </div>

              {/* Offers & Promo Code */}
              <div className="bg-orange-50/70 border border-orange-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800">
                  <FiTag className="text-[#e8621a]" /> Offers & Promo Code
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    disabled={Boolean(appliedOffer)}
                    placeholder="Enter coupon code..."
                    className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold uppercase bg-white focus:outline-none focus:border-[#e8621a]"
                  />
                  {appliedOffer ? (
                    <button
                      type="button"
                      onClick={() => { setAppliedOffer(null); setPromoCode(""); setOfferMsg(""); }}
                      className="px-4 py-2 rounded-xl bg-red-100 text-red-700 text-xs font-bold"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={applyingOffer || !promoCode.trim()}
                      onClick={() => handleApplyOffer({ code: promoCode })}
                      className="px-4 py-2 rounded-xl bg-[#e8621a] text-white text-xs font-bold disabled:opacity-50"
                    >
                      {applyingOffer ? "..." : "Apply"}
                    </button>
                  )}
                </div>

                {offers.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {offers.map((off) => (
                      <button
                        key={off._id}
                        type="button"
                        onClick={() => handleApplyOffer({ offerId: off._id, code: off.code })}
                        className={`shrink-0 px-3 py-1.5 rounded-xl border text-left transition-all ${
                          appliedOffer?._id === off._id
                            ? "bg-[#e8621a]/10 border-[#e8621a]"
                            : "bg-white border-orange-200 hover:border-[#e8621a]"
                        }`}
                      >
                        <div className="text-[11px] font-bold text-[#e8621a]">
                          {off.code || off.title} • {off.discountType === "percentage" ? `${off.discountValue}% OFF` : `₹${off.discountValue} OFF`}
                        </div>
                        <div className="text-[10px] text-gray-500 truncate max-w-[160px]">{off.title}</div>
                      </button>
                    ))}
                  </div>
                )}

                {offerMsg && (
                  <p className={`text-xs font-semibold ${offerOk ? "text-green-700" : "text-red-600"}`}>
                    {offerMsg}
                  </p>
                )}
              </div>

              {/* Special Instructions */}
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">Special Instructions (Optional)</label>
                <input
                  type="text"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Any special request..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a]"
                />
              </div>

              {/* Price Summary */}
              <div className="bg-gray-50 rounded-2xl p-3.5 text-xs space-y-1 border border-gray-100">
                <div className="flex justify-between text-gray-600">
                  <span>Puja Total</span>
                  <span>₹{baseAmount}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-green-700 font-semibold">
                    <span>Offer Discount</span>
                    <span>-₹{discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-gray-800 pt-1 border-t border-gray-200">
                  <span>Payable Now ({paymentType === "full" ? "100%" : "25% Advance"})</span>
                  <span className="text-[#e8621a] text-sm">₹{payableAmount}</span>
                </div>
              </div>

              {bookingError && <p className="text-xs text-red-600 font-semibold">{bookingError}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white font-bold text-sm shadow-lg disabled:opacity-60"
              >
                {submitting ? "Opening Razorpay..." : `Pay ₹${payableAmount} & Confirm Booking`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
