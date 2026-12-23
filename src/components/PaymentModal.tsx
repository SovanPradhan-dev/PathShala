import { useEffect, useState } from 'react'
import { Check, Copy, QrCode, X } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import type { PortalSettings } from '../lib/types'
import { useAuth } from '../contexts/AuthContext'
import { getBatchOptions } from '../lib/courseCatalog'

export function PaymentModal({ open, onClose, initialBatch }: { open: boolean; onClose: () => void; initialBatch?: string }) {
  const [settings, setSettings] = useState<PortalSettings | null>(null)
  const batches = getBatchOptions(settings?.batches)
  const [batch, setBatch] = useState(initialBatch || batches[0]?.name || '')
  const [utr, setUtr] = useState('')
  const [saving, setSaving] = useState(false)
  const { user } = useAuth()

  useEffect(() => {
    if (!open) return
    void supabase.from('portal_settings').select('*').eq('id', 1).maybeSingle()
      .then(({ data, error }) => {
        if (error) toast.error('Unable to load payment details.')
        else {
          const next = data as PortalSettings | null
          setSettings(next)
          const options = getBatchOptions(next?.batches)
          setBatch(initialBatch && options.some((item) => item.name === initialBatch) ? initialBatch : options[0]?.name || '')
        }
      })
  }, [open, initialBatch])

  if (!open) return null

  async function copyUpi() {
    if (!settings?.upi_id) return
    try {
      await navigator.clipboard.writeText(settings.upi_id)
      toast.success('UPI ID copied')
    } catch {
      toast.error('Could not copy the UPI ID')
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!user) {
      toast.error('Create a student account or sign in before submitting payment details.')
      return
    }
    if (!/^[a-zA-Z0-9-]{8,30}$/.test(utr.trim())) {
      toast.error('Enter a valid UPI transaction ID / UTR.')
      return
    }
    setSaving(true)
    const { error } = await supabase.from('profiles').update({ payment_ref: utr.trim(), payment_batch: batch }).eq('id', user.id)
    setSaving(false)
    if (error) {
      toast.error(`Payment reference could not be submitted: ${error.message}`)
      return
    }
    toast.success('Payment reference submitted for verification')
    setUtr('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="payment-title" className="my-auto w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-start justify-between">
          <div><p className="mb-1 text-xs font-bold uppercase tracking-[.16em] text-indigo-600">Enrollment payment</p><h2 id="payment-title" className="font-display text-2xl font-extrabold text-slate-900">Activate your study access</h2></div>
          <button onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close"><X size={20} /></button>
        </div>
        <div className="grid gap-5 sm:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
            {settings?.qr_image_url ? <img src={settings.qr_image_url} alt="UPI payment QR code" className="aspect-square w-full rounded-xl object-contain" /> : <div className="grid aspect-square w-full place-items-center rounded-xl bg-white text-indigo-600"><QrCode size={64} /></div>}
            <p className="mt-3 text-xs text-slate-500">Scan using any UPI app</p>
            <div className="mt-2 flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-xs"><span className="truncate font-mono text-slate-700">{settings?.upi_id || 'UPI ID not configured'}</span><button aria-label="Copy UPI ID" onClick={() => void copyUpi()} className="ml-2 text-indigo-600"><Copy size={15} /></button></div>
          </div>
          <form onSubmit={(event) => void submit(event)} className="space-y-4">
            <label className="form-label">Select your batch
              <select className="form-input mt-1.5" value={batch} onChange={(event) => setBatch(event.target.value)}>{batches.map((item) => <option key={item.name}>{item.name}</option>)}</select>
            </label>
            <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3"><span className="text-sm font-medium text-slate-600">Course fee</span><strong className="font-display text-lg text-indigo-700">₹{(batches.find((item) => item.name === batch)?.fee ?? 0).toLocaleString('en-IN')}</strong></div>
            <label className="form-label">UPI Transaction ID / UTR
              <input className="form-input mt-1.5 font-mono" autoComplete="off" placeholder="e.g. 412988310294" value={utr} onChange={(event) => setUtr(event.target.value)} required minLength={8} maxLength={30} />
            </label>
            <button type="submit" className="btn-primary w-full" disabled={saving}>{saving ? 'Submitting…' : <><Check size={17} /> Submit for verification</>}</button>
            <p className="text-center text-xs leading-relaxed text-slate-500">Access is enabled after your payment is verified by the institute.</p>
          </form>
        </div>
      </section>
    </div>
  )
}
