export const DEFAULT_INSTITUTE_NAME = "Raju Sir's Pathshala"
export const DEFAULT_TEACHER_NAME = 'Raju Sir'

export function getInstituteName(value?: string | null): string {
  return !value || value === 'Apex Tuition Academy' ? DEFAULT_INSTITUTE_NAME : value
}

export function getTeacherName(value?: string | null): string {
  return !value || value === 'Lead Educator' ? DEFAULT_TEACHER_NAME : value
}
