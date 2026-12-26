export function allowLocalOsPreview(environment: string | undefined, hostname: string) {
  return environment === 'development' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}
