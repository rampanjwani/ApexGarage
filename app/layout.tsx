import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/permanent-marker/latin-400.css'
import './studio.css'

export const metadata = {
  title: 'Apex 47 Garage — Interactive 3D Portfolio Demo',
  description: 'An independent web design portfolio project featuring a fictional garage, an interactive Chevrolet Bel Air and a simulated service request.',
  robots: {index:false,follow:false}
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
