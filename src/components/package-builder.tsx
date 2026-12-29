"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Check, Minus, Plus, Sparkles } from "lucide-react";

const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "6285156135259";

const packages = [
  {
    key: "bronze", name: "Bronze", price: 250000, note: "For the essential moments", featured: false,
    features: ["Virtual photobooth · Photo only", "1 free frame design", "100 printed QR cards", "7-day photo access", "Unlimited photos"],
  },
  {
    key: "silver", name: "Silver", price: 350000, note: "A little more to remember", featured: true,
    features: ["Virtual photobooth · Photo & voice messages", "2 free frame designs", "200 printed QR cards", "Unlimited QR access", "10-day photo access", "Unlimited photos"],
  },
  {
    key: "gold", name: "Gold", price: 450000, note: "The complete memory experience", featured: false,
    features: ["Virtual photobooth · Photo & voice messages", "3 free frame designs", "300 printed QR cards", "Unlimited QR access", "14-day photo access", "Unlimited photos"],
  },
] as const;

const addOns = [
  { key: "frame", name: "Custom Desain Frame", detail: "Desain frame khusus sesuai tema dan identitas pernikahan.", price: 25000, unit: "per desain" },
  { key: "qr", name: "Tambah Cetak QR", detail: "Tambahan 100 kartu QR untuk dibagikan kepada tamu.", price: 50000, unit: "per 100 pcs" },
  { key: "banner", name: "Cetak QR Banner X", detail: "Banner X berisi QR event agar tamu lebih mudah mengakses photobooth.", price: 100000, unit: "per banner" },
] as const;

type AddOnKey = typeof addOns[number]["key"];

function rupiah(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

export function PackageBuilder() {
  const [selectedPackage, setSelectedPackage] = useState<(typeof packages)[number]["key"]>("silver");
  const [selectedAddOns, setSelectedAddOns] = useState<Record<AddOnKey, number>>({ frame: 0, qr: 0, banner: 0 });
  const [coupleNames, setCoupleNames] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [showOrder, setShowOrder] = useState(false);

  const currentPackage = packages.find(item => item.key === selectedPackage)!;
  const addOnTotal = useMemo(() => addOns.reduce((sum, item) => sum + item.price * selectedAddOns[item.key], 0), [selectedAddOns]);
  const total = currentPackage.price + addOnTotal;
  const selectedAddOnCount = Object.keys(selectedAddOns).reduce((sum, key) => sum + selectedAddOns[key as AddOnKey], 0);
  const hasAddOns = selectedAddOnCount > 0;

  function updateAddOn(key: AddOnKey, delta: number) {
    setSelectedAddOns(current => ({ ...current, [key]: Math.max(0, Math.min(10, current[key] + delta)) }));
  }

  async function orderViaWhatsApp() {
    if (!coupleNames.trim() || !customerEmail.trim()) return;
    setOrderLoading(true);
    setOrderError("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageKey: selectedPackage, coupleNames, eventDate: eventDate || null, customerEmail,
          addOns: { custom_frame: selectedAddOns.frame, extra_qr_100: selectedAddOns.qr, qr_x_banner: selectedAddOns.banner },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Pesanan belum berhasil disimpan.");
      const lines = [
      "Halo Evermemory! Saya ingin memesan paket photobooth virtual.",
      "",
      `Nomor pesanan: ${result.orderNumber}`,
      `Nama pasangan: ${coupleNames.trim()}`,
      `Email akun Evermemory: ${customerEmail.trim()}`,
      `Tanggal acara: ${eventDate || "Belum ditentukan"}`,
      `Paket: ${currentPackage.name} — ${rupiah(currentPackage.price)}`,
      "Add-on:",
      ...(hasAddOns ? addOns.filter(item => selectedAddOns[item.key] > 0).map(item => `- ${item.name} (${selectedAddOns[item.key]} ${item.unit}) — ${rupiah(item.price * selectedAddOns[item.key])}`) : ["- Tidak ada"]),
      "",
      `Estimasi total: ${rupiah(total)}`,
      "Mohon informasi ketersediaan dan langkah pembayaran. Terima kasih!",
    ];
      window.location.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    } catch (error) {
      setOrderError(error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setOrderLoading(false);
    }
  }

  return <section className="pricing-section" id="pricing">
    <div className="section-intro"><p className="eyebrow">A PACKAGE FOR EVERY STORY</p><h2>Choose how you want<br/><em>to keep the memories.</em></h2><p>One event, one beautiful collection of moments. Choose your package and make it even more personal with thoughtful add-ons.</p></div>
    <div className="package-grid">
      {packages.map(item => <article key={item.key} className={`package-card ${item.featured ? "package-featured" : ""} ${selectedPackage === item.key ? "package-selected" : ""}`}>
        {item.featured && <span className="package-ribbon">MOST LOVED</span>}
        <div className="package-top"><span className="package-name">{item.name}</span><p>{item.note}</p></div>
        <div className="package-price">{rupiah(item.price)}<small>/ event</small></div>
        <ul>{item.features.map(feature => <li key={feature}><Check size={15}/><span>{feature}</span></li>)}</ul>
        <button className={`button ${selectedPackage === item.key ? "button-dark" : "button-outline"} button-full`} onClick={() => { setSelectedPackage(item.key); setShowOrder(true); }}>{selectedPackage === item.key ? "Paket dipilih" : "Pilih paket"}{selectedPackage === item.key && <Check size={15}/>}</button>
      </article>)}
    </div>
    <div className="addons-block" id="addons">
      <div className="addons-heading"><div><p className="eyebrow">MAKE IT MORE PERSONAL</p><h3>Thoughtful little <em>extras.</em></h3><p>Lengkapi pengalaman photobooth dengan tambahan yang sesuai kebutuhan acara.</p></div><div className="addons-stamp"><Sparkles size={18}/><span>THE<br/>EXTRAS</span></div></div>
      <div className="addons-grid">
        {addOns.map(item => <article className="addon-card" key={item.key}>
          <div className={`addon-art addon-art-${item.key}`} aria-hidden="true"><span>{item.key === "frame" ? "A & B" : item.key === "qr" ? "SCAN ME" : "YOUR DAY"}</span><i>{item.key === "banner" ? "QR" : "♡"}</i></div>
          <div className="addon-info"><div><h4>{item.name}</h4><p>{item.detail}</p><strong>{rupiah(item.price)} <small>{item.unit}</small></strong></div>
            <div className="quantity-control"><button aria-label={`Kurangi ${item.name}`} onClick={() => updateAddOn(item.key, -1)} disabled={selectedAddOns[item.key] === 0}><Minus size={14}/></button><span>{selectedAddOns[item.key]}</span><button aria-label={`Tambah ${item.name}`} onClick={() => updateAddOn(item.key, 1)}><Plus size={14}/></button></div>
          </div>
        </article>)}
      </div>
    </div>
    <div className="order-summary" id="order-summary">
      <div><p className="eyebrow">YOUR SELECTION</p><h3>{currentPackage.name} <span>+ {selectedAddOnCount} add-on</span></h3><p className="small-muted">Pemesanan dan konfirmasi pembayaran dilakukan langsung melalui WhatsApp.</p></div>
      <div className="summary-total"><span>Estimasi total</span><strong>{rupiah(total)}</strong></div>
      <button className="button button-dark" onClick={() => setShowOrder(true)}>Lanjutkan pemesanan <ArrowUpRight size={16}/></button>
    </div>
    {showOrder && <div className="order-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowOrder(false); }}>
      <div className="order-modal" role="dialog" aria-modal="true" aria-labelledby="order-title">
        <button className="modal-close" onClick={() => setShowOrder(false)} aria-label="Tutup">×</button>
        <p className="eyebrow">ONE STEP CLOSER TO YOUR DAY</p><h3 id="order-title">Let's make it <em>memorable.</em></h3><p className="small-muted">Isi detail singkat berikut. Pesanan akan diteruskan ke WhatsApp Evermemory.</p>
        <label>Nama pasangan<input value={coupleNames} onChange={event => setCoupleNames(event.target.value)} placeholder="Contoh: Alya & Bima" maxLength={80}/></label>
        <label>Email akun Evermemory<input type="email" value={customerEmail} onChange={event => setCustomerEmail(event.target.value)} placeholder="nama@email.com" maxLength={254}/></label>
        <label>Tanggal acara<input type="date" value={eventDate} onChange={event => setEventDate(event.target.value)}/></label>
        <div className="modal-order-total"><span>{currentPackage.name} + add-on</span><strong>{rupiah(total)}</strong></div>
        {orderError && <p className="error-text">{orderError}</p>}
        <button className="button button-dark button-full" disabled={!coupleNames.trim() || !customerEmail.trim() || orderLoading} onClick={orderViaWhatsApp}>{orderLoading ? "Menyimpan pesanan…" : "Pesan melalui WhatsApp"} <ArrowUpRight size={16}/></button>
        <p className="modal-footnote">Belum ada pembayaran otomatis. Admin akan membantu proses pembayaran dan aktivasi event.</p>
      </div>
    </div>}
  </section>;
}
