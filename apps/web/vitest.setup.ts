/**
 * Vitest global setup.
 *
 * jsdom does not implement PointerEvent capture APIs
 * (setPointerCapture / releasePointerCapture / hasPointerCapture),
 * which the canvas InputController relies on. Polyfill them on
 * Element.prototype so DOM-based canvas tests can run in jsdom.
 */

if (typeof Element !== 'undefined') {
  const elementProto = Element.prototype as unknown as Record<string, unknown>;

  if (typeof elementProto.setPointerCapture !== 'function') {
    elementProto.setPointerCapture = function setPointerCapture() {
      // No-op: jsdom has no real pointer capture.
    };
  }

  if (typeof elementProto.releasePointerCapture !== 'function') {
    elementProto.releasePointerCapture = function releasePointerCapture() {
      // No-op.
    };
  }

  if (typeof elementProto.hasPointerCapture !== 'function') {
    elementProto.hasPointerCapture = function hasPointerCapture() {
      return false;
    };
  }
}

// jsdom ships PointerEvent since v25; older versions need a MouseEvent-based shim.
if (typeof PointerEvent === 'undefined' && typeof MouseEvent !== 'undefined') {
  class PointerEventPolyfill extends MouseEvent {
    readonly pointerId: number;
    readonly pressure: number;

    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pressure = init.pressure ?? 0;
    }
  }

  (globalThis as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent =
    PointerEventPolyfill as unknown as typeof PointerEvent;
}
