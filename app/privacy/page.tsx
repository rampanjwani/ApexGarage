import styles from './privacy.module.css'

export const metadata = {
  title: 'Privacy & credits — Apex 47 Garage',
  description: 'Privacy policy, project disclosures and asset licenses for the Apex 47 Garage portfolio demo.'
}

// Only a deliberately published address belongs here. Never use the demo email.
const contact=process.env.PORTFOLIO_PRIVACY_EMAIL?.trim()

export default function Privacy(){
  return <main className={styles.policy}>
    <a className={styles.back} href="/">← Apex 47 Garage</a>
    <h1>Privacy <span>&amp; credits</span></h1>
    <p className={styles.lead}>Apex 47 Garage is a fictional repair shop created for an independent web design portfolio. The address, contact details, services and hours are illustrative. No repairs or appointments are offered.</p>

    <section>
      <h2>Privacy policy</h2>
      <h3>Service request demo</h3>
      <p>Please use sample details. The review button displays your entries in this tab. The site does not send them to a server, email them or save them in browser storage. Select Reset to clear the form and review. Your browser may restore form fields when you return to a page.</p>
      <h3>How the tour runs</h3>
      <p>Your browser uses available device and network hints, screen size, motion preferences and frame timing to adjust 3D quality locally. The quality setting determines which files it requests. Sound files load when you enable sound. The site serves its fonts, models and audio from this domain.</p>
      <p>The demo code sets no cookies and includes no analytics, advertising pixels or session recording. Your browser may cache files to speed up later visits. You can clear them in your browser settings.</p>
      <h3>Hosting and external links</h3>
      <p>To deliver and protect the site, the hosting provider may process your IP address, requested URL, browser information, request time and response status. Logs may be processed outside your country. Retention depends on the provider and its settings.</p>
      <p>For deployments on <a href="https://www.netlify.com/privacy/">Netlify</a> or <a href="https://vercel.com/legal/privacy-notice">Vercel</a>, see the relevant provider’s privacy notice. External links open sites with their own privacy practices.</p>
      <h3>Questions and requests</h3>
      <p>For privacy questions or requests about access, correction or deletion, {contact
        ? <>email the portfolio owner at <a href={'mailto:'+contact}>{contact}</a></>
        : <>use the contact details on the portfolio that linked you to this demo</>}. Include the site URL and approximate visit time so the owner can identify the deployment. The simulated service form cannot deliver messages.</p>
    </section>

    <section id="credits">
      <h2>Credits &amp; licenses</h2>
      <p>This independent project has no affiliation with, sponsorship from or endorsement by Chevrolet or General Motors. Vehicle names, emblems and trademarks belong to their respective owners.</p>
      <h3>Vehicle</h3>
      <p><a href="https://blendswap.com/blend/4405">1956 Chevrolet Bel Air Convertible</a> by kxlexk, licensed under <a href="https://creativecommons.org/licenses/by/3.0/">Creative Commons Attribution 3.0</a>. Web adaptations include conversion, compression, animation, material changes, a loading silhouette, brake assemblies and a spare wheel.</p>
      <h3>Lighting and sound</h3>
      <p><a href="https://polyhaven.com/a/studio_small_08">Studio Small 08</a> from Poly Haven provides the reflections. The <a href="/sounds/credits.txt">17 Freesound recordings</a> were edited for the tour. Both the lighting asset and recordings were released under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>.</p>
      <h3>Typography and software</h3>
      <p>Anton and Barlow Condensed use the SIL Open Font License. Permanent Marker uses Apache 2.0. The tour uses Next.js, React, Three.js, React Three Fiber, Drei, GSAP and Lucide.</p>
      <a className={styles.back} href="/third-party-notices.txt">Third-party notices &amp; licenses →</a>
    </section>
  </main>
}
