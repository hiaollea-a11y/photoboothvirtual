import Link from "next/link";
import { ArrowUpRight, Camera, Heart, Images, Mic2, QrCode, Sparkles } from "lucide-react";
import { Brand } from "@/components/brand";
import { PackageBuilder } from "@/components/package-builder";

export default function Home() {
  return <main className="marketing">
    <nav className="marketing-nav"><Brand/><div className="nav-links"><a href="#experience">Experience</a><a href="#features">Features</a><a href="#pricing">Packages</a><a href="#addons">Add-ons</a></div><Link className="button button-dark button-small" href="/login">Sign in <ArrowUpRight size={15}/></Link></nav>
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow"><span className="gold-line"/> THE ART OF KEEPING MOMENTS</p>
        <h1>Little moments.<br/><em>Forever remembered.</em></h1>
        <p className="hero-description">A beautifully simple wedding photobooth experience. Let your guests capture the joy, leave a wish, and become part of your story.</p>
        <div className="hero-actions"><Link className="button button-dark" href="/login">Create your event <ArrowUpRight size={17}/></Link><Link className="text-link" href="/e/alya-bima">Try the photobooth demo <span>↗</span></Link></div>
        <div className="hero-note"><span className="tiny-avatars"><i>A</i><i>B</i><i>♡</i></span><span>Made for the moments that matter.</span></div>
      </div>
      <div className="hero-art">
        <div className="photo-card photo-card-back"><div className="photo-placeholder photo-one"/></div>
        <div className="photo-card photo-card-front"><div className="photo-placeholder photo-two"/><div className="photo-caption"><span>ALYA & BIMA</span><span>14 · 02 · 2027</span></div></div>
        <div className="floating-note"><Sparkles size={15}/><span>A day to remember</span></div>
      </div>
    </section>
    <section className="intro-band" id="experience"><p>MORE THAN A PHOTOBOOTH</p><h2>A little piece of your day,<br/><em>kept close forever.</em></h2><span>One thoughtful experience for every guest, and a private collection of memories for you.</span></section>
    <section className="feature-grid" id="features">
      <article className="feature-card feature-large"><div className="feature-icon"><Camera/></div><p className="eyebrow">01 / CAPTURE</p><h3>Made for the moment.</h3><p>Guests take beautiful photos right from their phones. No app, no account, no complicated steps.</p><div className="feature-visual visual-camera"><div className="camera-frame"><span>03</span><div/></div></div></article>
      <article className="feature-card"><div className="feature-icon"><Heart/></div><p className="eyebrow">02 / PERSONALISE</p><h3>Your day, your design.</h3><p>Choose an editorial template or make it your own with custom event branding.</p><div className="swatch-row"><i/><i/><i/><i/></div></article>
      <article className="feature-card"><div className="feature-icon"><Images/></div><p className="eyebrow">03 / REMEMBER</p><h3>Memories, privately kept.</h3><p>Every photo lives in your private couple gallery, ready to revisit and download.</p><div className="gallery-mini"><i/><i/><i/></div></article>
    </section>
    <section className="experience-strip"><div><p className="eyebrow">A THOUGHTFUL GUEST EXPERIENCE</p><h2>Every guest leaves<br/><em>a little something behind.</em></h2><p>From candid photographs to heartfelt voice wishes, every contribution becomes part of your wedding story.</p></div><div className="experience-points"><div><Camera/><span><strong>Photo memories</strong><small>Moments captured by your guests.</small></span></div><div><Mic2/><span><strong>Voice messages</strong><small>Hear the wishes, laughter and love.</small></span></div><div><QrCode/><span><strong>One simple QR</strong><small>Easy access from every phone.</small></span></div></div></section>
    <PackageBuilder/>
    <section className="demo-cta"><div><p className="eyebrow">SEE IT BEFORE YOUR DAY</p><h2>Take a little <em>test shot.</em></h2><p>Try the guest experience directly from your phone. No account needed for the demo.</p></div><Link className="button button-dark" href="/e/alya-bima">Try photobooth demo <ArrowUpRight size={16}/></Link></section>
    <section className="closing-cta"><p className="eyebrow">YOUR STORY STARTS HERE</p><h2>Keep the feeling.<br/><em>Keep the memories.</em></h2><Link className="button button-light" href="/login">Start your wedding memories <ArrowUpRight size={17}/></Link></section>
    <footer className="marketing-footer"><Brand/><span>© 2026 Evermemory. Made for memories.</span><span>Privacy · Terms</span></footer>
  </main>;
}
