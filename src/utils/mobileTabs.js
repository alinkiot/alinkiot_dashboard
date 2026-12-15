const TAB_WRAP = '.el-tabs__nav-wrap.is-scrollable:not(.is-left):not(.is-right)'

function isMobile() {
  return window.matchMedia && window.matchMedia('(max-width: 768px)').matches
}

function syncArrows(wrap) {
  const scroll = wrap.querySelector('.el-tabs__nav-scroll')
  if (!scroll) return

  const maxScroll = Math.max(0, scroll.scrollWidth - scroll.clientWidth)
  const prev = wrap.querySelector('.el-tabs__nav-prev')
  const next = wrap.querySelector('.el-tabs__nav-next')
  if (prev) prev.classList.toggle('is-disabled', scroll.scrollLeft <= 1)
  if (next) next.classList.toggle('is-disabled', scroll.scrollLeft >= maxScroll - 1)
}

// Element UI moves the tab strip with a transform when its arrows are clicked.
// On mobile we scroll the inner viewport instead, so the arrows stay fixed while
// both touch gestures and the arrows move the same tab strip.
export default function installMobileTabs() {
  if (typeof document === 'undefined') return

  document.addEventListener('click', event => {
    if (!isMobile()) return
    const arrow = event.target.closest && event.target.closest('.el-tabs__nav-prev, .el-tabs__nav-next')
    if (!arrow) return
    const wrap = arrow.closest(TAB_WRAP)
    if (!wrap) return

    event.preventDefault()
    event.stopImmediatePropagation()

    const scroll = wrap.querySelector('.el-tabs__nav-scroll')
    if (!scroll) return
    const distance = Math.max(120, Math.round(scroll.clientWidth * 0.65))
    scroll.scrollBy({
      left: arrow.classList.contains('el-tabs__nav-prev') ? -distance : distance,
      behavior: 'smooth'
    })
  }, true)

  // Capture scroll because scroll events do not bubble. This also updates the
  // disabled state while the user swipes or drags the tab strip.
  document.addEventListener('scroll', event => {
    if (!isMobile() || !event.target.classList || !event.target.classList.contains('el-tabs__nav-scroll')) return
    const wrap = event.target.closest(TAB_WRAP)
    if (wrap) syncArrows(wrap)
  }, true)

  window.addEventListener('resize', () => {
    if (!isMobile()) return
    document.querySelectorAll(TAB_WRAP).forEach(syncArrows)
  })
}
