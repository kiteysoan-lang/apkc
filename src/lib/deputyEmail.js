const emailPattern = /^[a-z0-9][a-z0-9._-]*@apkc\.cd$/

export function getDefaultDeputyEmail(deputy = {}) {
  const name = deputy.last_name && deputy.post_name
    ? `${deputy.last_name}${deputy.post_name}`
    : deputy.full_name || ''
  const localPart = name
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
    || (deputy.last_name && deputy.post_name
      ? getDefaultDeputyEmail(deputy)
      : deputy.slug ? `${deputy.slug}@apkc.cd` : getDefaultDeputyEmail(deputy))
}
