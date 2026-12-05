import { redirect } from 'next/navigation'

// This app is only the CMS: send visitors of the root address to the admin panel.
export default function Home() {
  redirect('/admin')
}
