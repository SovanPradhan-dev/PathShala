import { toast } from 'sonner'

export function installReaderDeterrents(): () => void {
  const prevent = (event: Event) => event.preventDefault()
  const onKeyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase()
    if (
      key === 'f12' ||
      key === 'printscreen' ||
      ((event.ctrlKey || event.metaKey) && ['s', 'p', 'u'].includes(key)) ||
      ((event.ctrlKey || event.metaKey) && event.shiftKey && ['i', 'j', 'c'].includes(key))
    ) {
      event.preventDefault()
      if (key === 'printscreen' && navigator.clipboard) {
        void navigator.clipboard.writeText('').catch(() => toast.warning('Clipboard clearing is unavailable in this browser.'))
      }
      toast.warning('This study material is protected.')
    }
  }
  document.addEventListener('contextmenu', prevent)
  document.addEventListener('dragstart', prevent)
  document.addEventListener('keydown', onKeyDown)
  return () => {
    document.removeEventListener('contextmenu', prevent)
    document.removeEventListener('dragstart', prevent)
    document.removeEventListener('keydown', onKeyDown)
  }
}
