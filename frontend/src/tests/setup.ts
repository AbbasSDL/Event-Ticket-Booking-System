import '@testing-library/jest-dom/vitest'

// jsdom does not expose the native dialog API. Browser verification covers modality.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
}
