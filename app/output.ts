/**
 * Copies the text shown in `source`. Returns false if the browser refuses,
 * and leaves the text selected so that the user can copy it.
 */
export async function copyFrom(source: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(source.textContent)
    return true
  } catch {
    const focused = document.activeElement
    source.focus()
    getSelection()?.selectAllChildren(source)
    // Deprecated, but it still works in some in-app browsers that block the clipboard above.
    if (!document.execCommand('copy')) return false
    getSelection()?.removeAllRanges()
    if (focused instanceof HTMLElement) focused.focus()
    return true
  }
}

export function downloadText(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
