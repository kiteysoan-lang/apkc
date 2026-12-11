const emailPattern = /^[a-z0-9][a-z0-9._-]*@apkc\.cd$/

export function getDefaultDeputyEmail(fullName = '') {
  const localPart = fullName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  return localPart ? `${localPart}@apkc.cd` : ''
}

export function isInstitutionalEmail(email) {
  return emailPattern.test(email)
}

export function getDeputyEmail(deputy) {
  return deputy.institutional_email?.trim().toLowerCase()
    || (deputy.slug ? `${deputy.slug}@apkc.cd` : getDefaultDeputyEmail(deputy.full_name))
}
