import { useEffect, useState } from "react"
import { FiSearch, FiPhoneCall, FiX } from "react-icons/fi"
import { FaStar, FaLanguage, FaGraduationCap } from "react-icons/fa"
import api from "../../api/axiosInstance"
import AstrologerBookingModal from "../../components/ui/AstrologerBookingModal"

const BACKEND_URL = (import.meta.env.VITE_API_BASE_URL || "https://api.pujapathsanskar.com/api").replace(/\/api\/?$/, "")

const formatMediaUrl = (url) => {
  if (!url) return ""
  let clean = String(url).replace(/\\/g, "/").trim()
  clean = clean.replace(/^http:\/\/(192\.168\.\d+\.\d+|localhost|127\.0\.0\.1):5000/, BACKEND_URL)
  if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("data:")) return clean
  const path = clean.startsWith("/") ? clean : `/${clean}`
  return `${BACKEND_URL}${path}`
}

export default function Astrologers() {
  const [astrologers, setAstrologers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [selectedAstro, setSelectedAstro] = useState(null)
  const [previewImg, setPreviewImg] = useState(null)

  useEffect(() => {
    setLoading(true)
    api.get("/astrologers/active")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.astrologers || []
        setAstrologers(list)
      })
      .catch(() => setAstrologers([]))
      .finally(() => setLoading(false))
  }, [])

  const filtered = astrologers.filter((a) => {
    const q = search.toLowerCase().trim()
    if (!q) return true
    return (
      a.name?.toLowerCase().includes(q) ||
      a.specialty?.toLowerCase().includes(q) ||
      a.languages?.toLowerCase().includes(q)
    )
  })

  return (
    <div className="min-h-screen bg-[#fffaf4] pt-28 pb-16 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="inline-block px-4 py-1 rounded-full bg-orange-100 text-[#e8621a] text-xs font-bold uppercase tracking-wider mb-3">
            Verified Vedic Astrologers
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-black text-gray-800">
            Consult Astrologers Online
          </h1>
          <p className="text-sm text-gray-500 mt-2">
            Book private 1-on-1 consultations with 100% Call Masking & instant Razorpay payment.
          </p>
        </div>

        {/* Search */}
        <div className="max-w-md mx-auto mb-8 relative">
          <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search astrologer by name, specialty, language..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-orange-100 bg-white shadow-sm text-sm focus:outline-none focus:border-[#e8621a]"
          />
        </div>

        {loading ? (
          <div className="py-20 text-center text-sm text-gray-500">Loading astrologers...</div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center text-sm text-gray-500">No astrologers found.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((a) => {
              const imgUrl = formatMediaUrl(a.image)
              const isOnline = a.status === "online"
              return (
                <div
                  key={a._id}
                  className="bg-white rounded-3xl p-5 border border-orange-100 shadow-sm hover:shadow-lg transition-all flex flex-col gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div
                      onClick={() => imgUrl && setPreviewImg({ src: imgUrl, name: a.name })}
                      className={`w-24 h-24 rounded-2xl overflow-hidden border-2 border-orange-100 shrink-0 bg-orange-50 flex items-center justify-center ${
                        imgUrl ? "cursor-pointer hover:scale-105 transition-transform" : ""
                      }`}
                    >
                      {imgUrl ? (
                        <img src={imgUrl} alt={a.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-2xl font-black text-[#e8621a]">
                          {(a.name || "A")[0].toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-gray-800 text-lg truncate">{a.name}</h3>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            isOnline ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {isOnline ? "Online" : "Offline"}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#f5a020] truncate mt-0.5">
                        {a.specialty || "Vedic Astrologer"}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-gray-500 mt-2">
                        <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                          <FaStar size={12} /> {a.rating || 5} ({a.reviews || 0})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FaGraduationCap size={12} className="text-[#e8621a]" /> {a.experience || "5+ Yrs"}
                        </span>
                      </div>
                      {a.languages && (
                        <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-1 truncate">
                          <FaLanguage size={13} /> {a.languages}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-100 mt-auto">
                    <div>
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Consultation Fee</p>
                      <p className="text-base font-black text-gray-800">₹{a.fees || 151} <span className="text-[11px] font-normal text-gray-400">/ 10 min</span></p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAstro(a)}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#e8621a] to-[#f5a020] text-white text-xs font-bold flex items-center gap-1.5 shadow-md hover:shadow-lg transition-all"
                    >
                      <FiPhoneCall size={14} /> Consult & Call
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {selectedAstro && (
        <AstrologerBookingModal
          astrologer={selectedAstro}
          onClose={() => setSelectedAstro(null)}
        />
      )}

      {previewImg && (
        <div
          onClick={() => setPreviewImg(null)}
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="relative max-w-md w-full flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3 px-1">
              <p className="text-white font-bold text-sm truncate pr-4">{previewImg.name}</p>
              <button
                type="button"
                onClick={() => setPreviewImg(null)}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              >
                <FiX size={18} />
              </button>
            </div>
            <div className="w-72 h-72 sm:w-96 sm:h-96 rounded-2xl overflow-hidden bg-gray-900 shadow-2xl border border-white/15 flex items-center justify-center">
              <img src={previewImg.src} alt={previewImg.name} className="w-full h-full object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
