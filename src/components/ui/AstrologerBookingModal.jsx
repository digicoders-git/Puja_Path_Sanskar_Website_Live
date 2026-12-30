import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { FiX, FiPhoneCall, FiPhoneOff, FiTag, FiShield, FiClock } from "react-icons/fi"
import { FaStar } from "react-icons/fa"
import api from "../../api/axiosInstance"
import { useLogin } from "../../context/LoginContext"
import WebAuthForm from "./WebAuthForm"

const TOPICS = [
  "Love & Marriage",
  "Career & Business",
  "Health & Peace",
  "Kundli & Vastu",
  "Other",
]

export default function AstrologerBookingModal({ astrologer, onClose }) {
  const { user, isLoggedIn } = useLogin()
  const [selectedTopic, setSelectedTopic] = useState(TOPICS[0])
  const [selectedPlanIdx, setSelectedPlanIdx] = useState(0)
  const [userPhone, setUserPhone] = useState(user?.mobile || "")

  const baseFees = Number(astrologer?.fees || 151)
  const plans = [
    { duration: "10 Min", minutes: 10, amount: baseFees },
    { duration: "20 Min", minutes: 20, amount: Math.round(baseFees * 1.8) },
    { duration: "30 Min", minutes: 30, amount: Math.round(baseFees * 2.5) },
  ]
  const currentPlan = plans[selectedPlanIdx] || plans[0]

  // Offers
  const [offers, setOffers] = useState([])
  const [promoCode, setPromoCode] = useState("")
  const [appliedOffer, setAppliedOffer] = useState(null)
  const [offerMsg, setOfferMsg] = useState("")
  const [offerOk, setOfferOk] = useState(false)
  const [applyingOffer, setApplyingOffer] = useState(false)

  // Session & Call Masking
  const [activeSession, setActiveSession] = useState(null)
  const [checkingSession, setCheckingSession] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [callActive, setCallActive] = useState(false)
  const [callInfo, setCallInfo] = useState(null)
  const [callLoading, setCallLoading] = useState(false)

  useEffect(() => {
    api.get("/offers?offerFor=astrologer")
      .then((res) => {
        const list = Array.isArray(res.data?.offers)
          ? res.data.offers.filter((o) => o.offerFor === "astrologer")
          : []
        setOffers(list)
      })
      .catch(() => {})
  }, [])

  const checkActiveSession = async () => {
    if (!isLoggedIn || !astrologer?._id) return
    setCheckingSession(true)
    try {
      const res = await api.get("/calls/astrology-history")
      const sessions = res.data?.sessions || res.data?.data || []
      const match = Array.isArray(sessions)
        ? sessions.find(
            (s) =>
              String(s.astrologerId || s.astrologer?._id || s.astrologer) === String(astrologer._id) &&
              s.status === "active" &&
              Number(s.remainingSeconds || 0) > 10
          )
        : null
      if (match) setActiveSession(match)
    } catch (_) {
    } finally {
      setCheckingSession(false)
    }
  }

  useEffect(() => {
    checkActiveSession()
  }, [isLoggedIn, astrologer?._id])

  useEffect(() => {
    if (user?.mobile && !userPhone) {
      setUserPhone(user.mobile)
    }
  }, [user?.mobile])

  useEffect(() => {
    setAppliedOffer(null)
    setOfferMsg("")
  }, [selectedPlanIdx])

  const discountAmount = appliedOffer?.discountAmount || 0
  const finalAmount = Math.max(1, currentPlan.amount - discountAmount)

  const handleApplyOffer = async ({ offerId, code } = {}) => {
    setApplyingOffer(true)
    setOfferMsg("")
    try {
      const res = await api.post("/offers/apply-astrologer", {
        ...(offerId ? { offerId } : {}),
        ...(code ? { code: code.trim().toUpperCase() } : {}),
        amount: currentPlan.amount,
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

  const handlePayAndBook = async (e) => {
    e.preventDefault()
    setError("")
    const cleanPhone = userPhone.replace(/\D/g, "")
    if (cleanPhone.length !== 10) {
      setError("Please enter a valid 10-digit mobile number for Call Masking.")
      return
    }
    if (!window.Razorpay) {
      setError("Razorpay checkout failed to load. Please refresh the page.")
      return
    }
    setSubmitting(true)
    try {
      const orderRes = await api.post("/payment/consultation", {
        astrologerId: astrologer._id,
        problemDescription: `${currentPlan.duration} - ${selectedTopic}`,
        amount: currentPlan.amount,
        durationMinutes: currentPlan.minutes,
        ...(appliedOffer?._id ? { offerId: appliedOffer._id } : {}),
        ...(appliedOffer?.code ? { offerCode: appliedOffer.code } : {}),
      })

      const payment = orderRes.data?.payment
      if (!orderRes.data?.success || !payment?.razorpayOrderId) {
        setError(orderRes.data?.message || "Failed to create consultation order.")
        setSubmitting(false)
        return
      }

      const options = {
        key: payment.key,
        amount: Math.round((payment.amount || finalAmount) * 100),
        currency: "INR",
        name: "PujaPath Sanskar",
        description: `${astrologer.name} - ${selectedTopic} (${currentPlan.duration})`,
        order_id: payment.razorpayOrderId,
        prefill: {
          name: user?.name || "",
          contact: userPhone.replace(/\D/g, "") || user?.mobile || "",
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
            const verifyRes = await api.post("/payment/verify-consultation", {
              razorpayOrderId: rzpRes.razorpay_order_id,
              razorpayPaymentId: rzpRes.razorpay_payment_id,
              razorpaySignature: rzpRes.razorpay_signature,
            })
            if (verifyRes.data?.success) {
              setActiveSession({
                astrologerId: astrologer._id,
                remainingSeconds: currentPlan.minutes * 60,
                planTitle: `${currentPlan.duration} Consultation`,
              })
            } else {
              setError(verifyRes.data?.message || "Payment verification failed.")
            }
          } catch (err) {
            setError(err.response?.data?.message || "Payment verification failed.")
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
        setError(resp.error?.description || "Payment failed.")
        setSubmitting(false)
      })
      rzp.open()
    } catch (err) {
      setError(err.response?.data?.message || "Error initiating consultation payment.")
      setSubmitting(false)
    }
  }

  const handleInitiateMaskedCall = async () => {
    setError("")
    const cleanPhone = userPhone.replace(/\D/g, "")
    if (cleanPhone.length !== 10) {
      setError("Please enter a valid 10-digit mobile number to connect the masked call.")
      return
    }
    setCallLoading(true)
    try {
      const res = await api.post("/calls/astrologer/initiate", {
        astrologerId: astrologer._id,
        userPhoneOverride: cleanPhone,
      })
      if (res.data?.success) {
        setCallActive(true)
        setCallInfo(res.data)
      } else {
        setError(res.data?.message || "Failed to initiate masked call.")
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to initiate masked call.")
    } finally {
      setCallLoading(false)
    }
  }

  const handleHangup = async () => {
    try {
      await api.post("/calls/hangup", {
        callSid: callInfo?.callSid,
        astrologerId: astrologer._id,
      })
    } catch (_) {}
    setCallActive(false)
    setCallInfo(null)
    checkActiveSession()
  }

  return createPortal(
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4"
    >
      <div
        className="bg-white w-full rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        style={{ maxWidth: !isLoggedIn ? "440px" : "560px" }}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-lg font-bold">{astrologer?.name || "Astrologer Consultation"}</h3>
            <p className="text-xs text-white/85 flex items-center gap-2">
              <span>{astrologer?.specialty || "Vedic Astrologer"}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 font-bold">
                <FaStar className="text-amber-200" size={11} /> {astrologer?.rating || 5}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {!isLoggedIn ? (
            <WebAuthForm />
          ) : checkingSession ? (
            <div className="py-12 text-center text-sm text-gray-500">Checking active consultation session...</div>
          ) : activeSession ? (
            <div className="space-y-4 py-2">
              <div className="bg-green-50 border border-green-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-green-700 flex items-center gap-1.5">
                    <FiShield /> Masked Call Session Ready
                  </span>
                  <span className="text-xs font-bold text-green-800 flex items-center gap-1">
                    <FiClock /> {Math.ceil((activeSession.remainingSeconds || 600) / 60)} Min Left
                  </span>
                </div>
                <p className="text-xs text-gray-600">
                  Your phone number is 100% private. Clicking <strong>Start Masked Call</strong> will connect your mobile ({user?.mobile || "registered number"}) to {astrologer?.name} via a secure virtual number.
                </p>
              </div>

              {callActive && callInfo && (
                <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 text-xs space-y-1.5">
                  <p className="font-bold text-[#e8621a]">Masked Call Initiated!</p>
                  <p className="text-gray-700">Please pick up the incoming call on your mobile phone.</p>
                  {callInfo.virtualNumber && (
                    <p className="text-gray-600">Virtual Number: <span className="font-bold">{callInfo.virtualNumber}</span></p>
                  )}
                  {callInfo.panditPhoneMasked && (
                    <p className="text-gray-600">Astrologer: <span className="font-bold">{callInfo.panditPhoneMasked}</span></p>
                  )}
                </div>
              )}

              {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

              {!callActive && (
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1">
                    Your Mobile Number (for Masked Call) *
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value.replace(/\D/g, ""))}
                    placeholder="Enter 10-digit mobile number (No OTP needed)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a]"
                  />
                </div>
              )}

              {callActive ? (
                <button
                  type="button"
                  onClick={handleHangup}
                  className="w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md"
                >
                  <FiPhoneOff size={18} /> End Masked Call
                </button>
              ) : (
                <button
                  type="button"
                  disabled={callLoading}
                  onClick={handleInitiateMaskedCall}
                  className="w-full py-3.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
                >
                  <FiPhoneCall size={18} /> {callLoading ? "Connecting Masked Call..." : "Start Masked Call Now"}
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handlePayAndBook} className="space-y-4">
              {/* Mobile Number for Call Masking (No OTP) */}
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1.5">
                  Mobile Number (for Call Masking) *
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={userPhone}
                  onChange={(e) => setUserPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 10-digit mobile number (No OTP needed)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a]"
                />
              </div>

              {/* Topic */}
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1.5">Consultation Topic</label>
                <div className="flex flex-wrap gap-2">
                  {TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSelectedTopic(t)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        selectedTopic === t
                          ? "bg-[#e8621a] text-white border-[#e8621a]"
                          : "bg-white text-gray-600 border-gray-200 hover:border-[#e8621a]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Plans */}
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1.5">Select Consultation Plan</label>
                <div className="grid grid-cols-3 gap-2.5">
                  {plans.map((p, idx) => (
                    <button
                      key={p.duration}
                      type="button"
                      onClick={() => setSelectedPlanIdx(idx)}
                      className={`p-3 rounded-2xl border text-center transition-all ${
                        selectedPlanIdx === idx
                          ? "bg-orange-50 border-[#e8621a] ring-2 ring-[#e8621a]/20"
                          : "bg-white border-gray-200 hover:border-orange-300"
                      }`}
                    >
                      <p className="text-xs font-bold text-gray-800">{p.duration}</p>
                      <p className="text-base font-black text-[#e8621a] mt-0.5">₹{p.amount}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Astrologer 1-Time Offers */}
              <div className="bg-orange-50/70 border border-orange-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800">
                  <FiTag className="text-[#e8621a]" /> Astrologer Offers (1-Time Use)
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    disabled={Boolean(appliedOffer)}
                    placeholder="Enter promo code..."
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

              {/* Price Summary */}
              <div className="bg-gray-50 rounded-2xl p-3.5 text-xs space-y-1 border border-gray-100">
                <div className="flex justify-between text-gray-600">
                  <span>Plan ({currentPlan.duration})</span>
                  <span>₹{currentPlan.amount}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-green-700 font-semibold">
                    <span>Offer Discount</span>
                    <span>-₹{discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-gray-800 pt-1 border-t border-gray-200">
                  <span>Payable Now</span>
                  <span className="text-[#e8621a] text-sm">₹{finalAmount}</span>
                </div>
              </div>

              {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white font-bold text-sm shadow-lg disabled:opacity-60"
              >
                {submitting ? "Opening Razorpay..." : `Pay ₹${finalAmount} & Start Masked Call`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
