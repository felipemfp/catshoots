export interface AimHandlers {
  onAim(dx: number, dy: number): void
  onRelease(dx: number, dy: number): void
  onCancel(): void
}

/**
 * Drag from anywhere on the page, not just the canvas: on a phone held upright the
 * canvas is a thin strip, too small to aim in. That is why this isn't Phaser input.
 * Returns a function that drops the current drag.
 */
export function listenForAim({ onAim, onRelease, onCancel }: AimHandlers): () => void {
  let drag: { id: number; x: number; y: number } | null = null

  const cancel = () => {
    if (!drag) return
    drag = null
    onCancel()
  }

  window.addEventListener('pointerdown', (e) => {
    if (drag || !e.isPrimary || e.button !== 0) return
    if (e.target instanceof Element && e.target.closest('button, dialog')) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    // Keeps the drag alive when the mouse leaves the window.
    document.documentElement.setPointerCapture(e.pointerId)
  })
  window.addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) onAim(e.clientX - drag.x, e.clientY - drag.y)
  })
  window.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    const { x, y } = drag
    drag = null
    onRelease(e.clientX - x, e.clientY - y)
  })
  window.addEventListener('pointercancel', (e) => {
    if (drag?.id === e.pointerId) cancel()
  })
  window.addEventListener('blur', cancel)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancel()
  })
  return cancel
}
