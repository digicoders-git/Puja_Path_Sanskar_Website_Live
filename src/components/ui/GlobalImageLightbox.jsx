import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { FiX } from "react-icons/fi"

export default function GlobalImageLightbox() {
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    const handleClick = (e) => {
      const target = e.target
      if (!(target instanceof HTMLImageElement)) return
      if (!target.src) return
      if (target.getAttribute("aria-hidden") === "true") return
      if (target.closest("[data-no-lightbox='true']")) return
      if (target.closest("header, nav, footer")) return

      const rect = target.getBoundingClientRect()
      if (rect.width < 48 || rect.height < 48) return

      e.preventDefault()
      e.stopPropagation()
      setPreview({
        src: target.currentSrc || target.src,
        alt: target.alt || "",
      })
    }

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setPreview(null)
    }

    document.addEventListener("click", handleClick, true)
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("click", handleClick, true)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  if (!preview) return null

  return createPortal(
    <div
      data-no-lightbox="true"
      onClick={() => setPreview(null)}
      className="fixed inset-0 z-[100000] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        className="relative max-w-4xl w-full flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setPreview(null)}
          className="absolute -top-11 right-0 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Close full image"
        >
          <FiX size={20} />
        </button>
        <img
          src={preview.src}
          alt={preview.alt}
          className="max-w-full max-h-[84vh] rounded-2xl object-contain shadow-2xl"
        />
        {preview.alt && (
          <p className="mt-3 text-white font-bold text-sm sm:text-base tracking-wide text-center">
            {preview.alt}
          </p>
        )}
      </div>
    </div>,
    document.body
  )
}
