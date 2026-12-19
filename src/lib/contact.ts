export function contactLink() {
  return process.env.CONTACT_EMAIL ? 'mailto:' + process.env.CONTACT_EMAIL : 'https://discord.gg/qEnkgupCmZ';
}
