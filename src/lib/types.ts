export type Profile = {
  id: string
  full_name: string
  phone: string
  email: string
  batch: string
  role: 'student' | 'admin'
  is_paid: boolean
  payment_ref: string | null
  payment_batch: string | null
  current_session_id: string | null
  created_at: string
}

export type Note = {
  id: string
  title: string
  chapter: string | null
  subject: string
  batch: string
  storage_path: string
  total_pages: number
  created_at: string
}

export type PortalSettings = {
  id: number
  institute_name: string
  teacher_name: string
  upi_id: string
  qr_image_url: string | null
  batches: BatchOption[]
}

export type BatchOption = {
  name: string
  fee: number
}
