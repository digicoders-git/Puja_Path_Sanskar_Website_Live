import { useEffect, useState } from "react"
import { FiCalendar, FiClock, FiMapPin, FiPhoneCall, FiPhoneOff, FiRefreshCw, FiLogOut, FiUser } from "react-icons/fi"
import { Sparkles } from "lucide-react"
import api from "../../api/axiosInstance"
import { useLogin } from "../../context/LoginContext"
import WebAuthForm from "../../components/ui/WebAuthForm"

export default function MyBookings() {
  const { user, isLoggedIn, logoutUser } = useLogin()
  const [tab, setTab] = useState("pandit")
  const [panditBookings, setPanditBookings] = useState([])
  const [astroConsultations, setAstroConsultations] = useState([])
  const [loading, setLoading] = useState(false)
  const [userPhone, setUserPhone] = useState(user?.mobile || "")
  const [callState, setCallState] = useState({
    loadingId: null,
    activeId: null,
    info: null,
    error: "",
  })

  useEffect(() => {
    if (user?.mobile && !userPhone) {
      setUserPhone(user.mobile)
    }
  }, [user?.mobile])

  const fetchAllBookings = async () => {
    if (!isLoggedIn) return
    setLoading(true)
    try {
      const [bRes, cRes] = await Promise.allSettled([
        api.get("/bookings/my-bookings"),
        api.get("/consultations/my-bookings"),
      ])
      if (bRes.status === "fulfilled") {
        const list = bRes.value.data?.bookings || bRes.value.data?.data || []
        setPanditBookings(Array.isArray(list) ? list : [])
      }
      if (cRes.status === "fulfilled") {
        const list = cRes.value.data?.bookings || cRes.value.data?.consultations || cRes.value.data?.data || []
        setAstroConsultations(Array.isArray(list) ? list : [])
      }
    } catch (_) {
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAllBookings()
  }, [isLoggedIn])

  const handlePanditMaskedCall = async (bookingId) => {
    const cleanPhone = userPhone.replace(/\D/g, "")
    if (cleanPhone.length !== 10) {
      setCallState((s) => ({ ...s, error: "Please enter a valid 10-digit mobile number above for Call Masking." }))
      return
    }
    setCallState({ loadingId: bookingId, activeId: null, info: null, error: "" })
    try {
      const res = await api.post("/calls/initiate", {
        bookingId,
        userPhoneOverride: cleanPhone,
      })
      if (res.data?.success) {
        setCallState({ loadingId: null, activeId: bookingId, info: res.data, error: "" })
      } else {
        setCallState({ loadingId: null, activeId: null, info: null, error: res.data?.message || "Failed to start masked call." })
      }
    } catch (err) {
      setCallState({
        loadingId: null,
        activeId: null,
        info: null,
        error: err.response?.data?.message || "Failed to start masked call.",
      })
    }
  }

  const handleAstroMaskedCall = async (consultation) => {
    const cleanPhone = userPhone.replace(/\D/g, "")
    if (cleanPhone.length !== 10) {
      setCallState((s) => ({ ...s, error: "Please enter a valid 10-digit mobile number above for Call Masking." }))
      return
    }
    const astroId = consultation.astrologer?._id || consultation.astrologer
    setCallState({ loadingId: consultation._id, activeId: null, info: null, error: "" })
    try {
      const res = await api.post("/calls/astrologer/initiate", {
        astrologerId: astroId,
        consultationId: consultation._id,
        userPhoneOverride: cleanPhone,
      })
      if (res.data?.success) {
        setCallState({ loadingId: null, activeId: consultation._id, info: res.data, error: "" })
      } else {
        setCallState({ loadingId: null, activeId: null, info: null, error: res.data?.message || "Failed to start masked call." })
      }
    } catch (err) {
      setCallState({
        loadingId: null,
        activeId: null,
        info: null,
        error: err.response?.data?.message || "Failed to start masked call.",
      })
    }
  }

  const handleHangup = async (item, isAstro = false) => {
    try {
      await api.post("/calls/hangup", {
        callSid: callState.info?.callSid,
        ...(isAstro
          ? { astrologerId: item.astrologer?._id || item.astrologer }
          : { bookingId: item._id }),
      })
    } catch (_) {}
    setCallState({ loadingId: null, activeId: null, info: null, error: "" })
  }

  return (
    <div className="min-h-screen bg-[#fffaf4] py-10 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-800">My Bookings &amp; Consultations</h1>
            <p className="text-sm text-gray-500 mt-1">
              Bookings made with your Gmail on App or Website are synced automatically.
            </p>
          </div>
          {isLoggedIn && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={fetchAllBookings}
                className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1.5 hover:border-[#e8621a] cursor-pointer"
              >
                <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
              </button>
              <button
                type="button"
                onClick={logoutUser}
                className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold flex items-center gap-1.5 hover:bg-red-100 cursor-pointer"
              >
                <FiLogOut size={14} /> Logout
              </button>
            </div>
          )}
        </div>

        {!isLoggedIn ? (
          <div className="bg-white rounded-3xl shadow-sm border border-orange-100 p-6 sm:p-10 max-w-md mx-auto">
            <WebAuthForm />
          </div>
        ) : (
          <>
            {/* User Info + Phone for Masked Call */}
            <div className="bg-white rounded-2xl border border-orange-100 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-orange-50 border border-orange-200 flex items-center justify-center text-[#e8621a]">
                  <FiUser size={20} />
                </div>
                <div>
                  <p className="font-bold text-gray-800 text-sm">{user?.name || "Devotee"}</p>
                  <p className="text-xs text-gray-500">{user?.email || user?.mobile || ""}</p>
                </div>
              </div>
              <div className="w-full sm:w-72">
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  Your Mobile Number (for Masked Call)
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={userPhone}
                  onChange={(e) => setUserPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 10-digit mobile number"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-[#e8621a]"
                />
              </div>
            </div>

            {callState.error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-4 py-3 rounded-xl">
                {callState.error}
              </div>
            )}

            {/* Tabs */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab("pandit")}
                className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  tab === "pandit"
                    ? "bg-[#e8621a] text-white shadow-sm"
                    : "bg-white text-gray-600 border border-gray-200"
                }`}
              >
                Pandit / Puja Bookings ({panditBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("astrologer")}
                className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  tab === "astrologer"
                    ? "bg-[#e8621a] text-white shadow-sm"
                    : "bg-white text-gray-600 border border-gray-200"
                }`}
              >
                Astrologer Consultations ({astroConsultations.length})
              </button>
            </div>

            {loading ? (
              <div className="py-16 text-center text-sm text-gray-500">Loading your bookings...</div>
            ) : tab === "pandit" ? (
              panditBookings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-sm text-gray-500">
                  No Pandit / Puja bookings found yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {panditBookings.map((b) => {
                    const pujaName = b.puja?.pujaName || b.puja?.name || b.pujaName || "Puja Booking"
                    const panditName = b.pandit?.fullName || b.pandit?.name || "Pandit Assigned Soon"
                    const isActiveCall = callState.activeId === b._id
                    const isCallLoading = callState.loadingId === b._id
                    const canCall = Boolean(b.pandit) && !["Cancelled", "Rejected"].includes(b.status)

                    return (
                      <div key={b._id} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-gray-800 text-base">{pujaName}</h3>
                            <p className="text-xs font-semibold text-[#e8621a] mt-0.5">{panditName}</p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-green-50 text-green-700">
                            {b.status || "Confirmed"}
                          </span>
                        </div>
                        <div className="text-xs text-gray-600 space-y-1">
                          {b.bookingDate && (
                            <p className="flex items-center gap-1.5">
                              <FiCalendar size={13} className="text-[#e8621a]" />
                              {new Date(b.bookingDate).toLocaleDateString()} {b.timeSlot ? `• ${b.timeSlot}` : ""}
                            </p>
                          )}
                          {b.address && (
                            <p className="flex items-start gap-1.5">
                              <FiMapPin size={13} className="text-[#e8621a] shrink-0 mt-0.5" />
                              <span className="line-clamp-2">{b.address}</span>
                            </p>
                          )}
                          <p className="font-bold text-gray-800 pt-1">
                            Total: ₹{b.totalAmount || b.amount || 0} • Paid: ₹{b.advanceAmount || b.paidAmount || b.amount || 0}
                          </p>
                        </div>

                        {isActiveCall && callState.info && (
                          <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-xs space-y-1">
                            <p className="font-bold text-[#e8621a]">Masked Call Initiated!</p>
                            <p className="text-gray-700">Pick up the incoming call on your mobile.</p>
                            {callState.info.virtualNumber && (
                              <p className="text-gray-600">Virtual Number: <b>{callState.info.virtualNumber}</b></p>
                            )}
                          </div>
                        )}

                        {canCall && (
                          isActiveCall ? (
                            <button
                              type="button"
                              onClick={() => handleHangup(b, false)}
                              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <FiPhoneOff size={15} /> End Masked Call
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isCallLoading}
                              onClick={() => handlePanditMaskedCall(b._id)}
                              className="w-full py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                            >
                              <FiPhoneCall size={15} /> {isCallLoading ? "Connecting..." : "Call Pandit (Masked)"}
                            </button>
                          )
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            ) : astroConsultations.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-sm text-gray-500">
                No Astrologer consultations found yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {astroConsultations.map((c) => {
                  const astroName = c.astrologer?.name || "Astrologer"
                  const isActiveCall = callState.activeId === c._id
                  const isCallLoading = callState.loadingId === c._id
                  const canCall = Boolean(c.astrologer) && c.paymentStatus === "Paid"

                  return (
                    <div key={c._id} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-gray-800 text-base flex items-center gap-1.5">
                            <Sparkles size={15} className="text-[#e8621a]" /> {astroName}
                          </h3>
                          <p className="text-xs text-gray-500 mt-0.5">{c.problemDescription || "Astrology Consultation"}</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-green-50 text-green-700">
                          {c.status || "Confirmed"}
                        </span>
                      </div>
                      <div className="text-xs text-gray-600 space-y-1">
                        {c.bookingDate && (
                          <p className="flex items-center gap-1.5">
                            <FiClock size={13} className="text-[#e8621a]" />
                            {new Date(c.bookingDate).toLocaleString()}
                          </p>
                        )}
                        <p className="font-bold text-gray-800">Amount: ₹{c.amount || 0}</p>
                      </div>

                      {isActiveCall && callState.info && (
                        <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-xs space-y-1">
                          <p className="font-bold text-[#e8621a]">Masked Call Initiated!</p>
                          <p className="text-gray-700">Pick up the incoming call on your mobile.</p>
                          {callState.info.virtualNumber && (
                            <p className="text-gray-600">Virtual Number: <b>{callState.info.virtualNumber}</b></p>
                          )}
                        </div>
                      )}

                      {canCall && (
                        isActiveCall ? (
                          <button
                            type="button"
                            onClick={() => handleHangup(c, true)}
                            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <FiPhoneOff size={15} /> End Masked Call
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isCallLoading}
                            onClick={() => handleAstroMaskedCall(c)}
                            className="w-full py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                          >
                            <FiPhoneCall size={15} /> {isCallLoading ? "Connecting..." : "Call Astrologer (Masked)"}
                          </button>
                        )
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
