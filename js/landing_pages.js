// =========================================================================
// 🎨 HATITIGA PLATFORM — COMPONENTS & PAGE VIEW RENDERERS
// =========================================================================

        const components = {
            badge: (text, customClasses = '') => {
                let colorClass = "bg-slate-100 text-slate-700 border-slate-200/80";
                if (text.includes("Export") || text.includes("SEO")) colorClass = "bg-blue-100 text-blue-700 border-blue-200";
                else if (text.includes("Premium") || text.includes("Corporate")) colorClass = "bg-slate-800 text-white border-slate-700";
                else if (text.includes("Popular")) colorClass = "bg-amber-100 text-amber-800 border-amber-300";
                else if (text.includes("Mobile") || text.includes("Fast")) colorClass = "bg-emerald-100 text-emerald-800 border-emerald-300";

                return `<span class="inline-block px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wider rounded-md border shadow-2xs transition-all ${colorClass} ${customClasses}">${text}</span>`;
            },

            // Real Screenshot Thumbnail Builder (Clean, minimalist visual presentation without visual clutter)
            cardCoverBuilder: (tpl) => {
                const imgPath = tpl.thumbnailUrl || `thumbnails/${tpl.id}.jpg`;
                const fallbackId = `cover-fb-${tpl.id}`;
                return `
                    <div class="w-full h-full relative overflow-hidden bg-slate-100 flex flex-col justify-between select-none font-sans">
                        <!-- Top browser mockup bar -->
                        <div class="relative z-10 border-b border-slate-200/80 flex items-center justify-between px-3 py-1.5 bg-slate-100 text-slate-600 text-[10px] font-mono shadow-xs">
                            <div class="flex items-center gap-1.5 flex-shrink-0">
                                <div class="w-2 h-2 rounded-full bg-red-400"></div>
                                <div class="w-2 h-2 rounded-full bg-amber-400"></div>
                                <div class="w-2 h-2 rounded-full bg-emerald-400"></div>
                            </div>
                            <span class="text-slate-500 truncate max-w-[150px] font-sans font-semibold text-[10px] bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs flex items-center gap-1">
                                <i class="fa-solid fa-lock text-[8px] text-emerald-500"></i> ${tpl.fileUrl}
                            </span>
                            <div class="w-4"></div>
                        </div>
                        
                        <!-- Real Website Theme Thumbnail Screenshot -->
                        <div class="relative flex-grow w-full h-full overflow-hidden bg-slate-200/60 flex items-center justify-center">
                            <img 
                                src="${imgPath}" 
                                alt="Preview Desain ${tpl.name}" 
                                loading="lazy"
                                decoding="async"
                                onerror="this.style.display='none'; const fb=document.getElementById('${fallbackId}'); if(fb) fb.style.display='flex';"
                                class="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                            />
                            
                            <!-- Fallback when generating screenshot -->
                            <div id="${fallbackId}" class="hidden absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center text-white p-4 text-center">
                                <i class="fa-solid fa-image text-4xl text-brand-500 mb-3 animate-pulse"></i>
                                <h4 class="font-black text-sm sm:text-base mb-1">${tpl.name}</h4>
                                <span class="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20"><i class="fa-solid fa-circle-notch fa-spin mr-1"></i> Sedang memuat foto visual...</span>
                            </div>

                            <!-- Hover Action Hint (Desktop) -->
                            <div class="hidden sm:flex absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-all duration-300 items-center justify-center z-20">
                                <span class="px-4 py-2.5 bg-brand-600 hover:bg-brand-500 text-white text-xs font-black rounded-xl flex items-center gap-2 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 shadow-lg">
                                    <i class="fa-solid fa-desktop text-sm"></i> Lihat Detail & Live Web
                                </span>
                            </div>
                        </div>
                    </div>
                `;
            },

            templateCard: (tpl) => `
                <div class="bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-brand-500 hover:-translate-y-1 sm:hover:-translate-y-1.5 transition-all duration-300 flex flex-col h-full group cursor-pointer shadow-2xs hover:shadow-xl" onclick="navigate('template-detail', {id: '${tpl.id}'})">
                    <div class="relative overflow-hidden aspect-[16/11] sm:aspect-auto sm:h-64 bg-slate-100 border-b border-slate-100 flex-shrink-0">
                        <div class="w-full h-full">
                            ${components.cardCoverBuilder(tpl)}
                        </div>
                        <!-- Mobile (<640px): Hanya 1 Badge di kanan bawah berukuran ringkas agar tidak menutupi top browser bar -->
                        <div class="sm:hidden absolute bottom-2 right-2 flex z-20 max-w-[85%] pointer-events-none justify-end">
                            ${tpl.badges && tpl.badges.length > 0 ? components.badge(tpl.badges[0], 'shadow-md') : ''}
                        </div>
                        <!-- Desktop (>=640px): Tampilkan semua badge di kanan bawah, teratur berbaris -->
                        <div class="hidden sm:flex absolute bottom-3 right-3 flex-wrap z-20 max-w-[90%] pointer-events-none justify-end gap-1.5">
                            ${tpl.badges ? tpl.badges.map(b => components.badge(b, 'shadow-md')).join('') : ''}
                        </div>
                    </div>
                    <div class="p-4 sm:p-6 md:p-7 flex-grow flex flex-col bg-white">
                        <div class="flex justify-between items-center mb-2 sm:mb-3">
                            <div class="text-[10px] sm:text-xs font-black text-brand-700 uppercase tracking-wider bg-brand-50/90 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md border border-brand-200/80">${tpl.category}</div>
                            <div class="text-[10px] sm:text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1.5"><i class="fa-solid fa-circle text-[6px]"></i> Siap Pakai</div>
                        </div>
                        <h3 class="text-lg sm:text-xl md:text-2xl font-black text-slate-900 mb-1.5 sm:mb-2.5 leading-snug group-hover:text-brand-600 transition-colors flex items-center justify-between">
                            <span>${tpl.name}</span>
                            <i class="fa-solid fa-arrow-up-right-from-square text-xs sm:text-sm text-slate-300 group-hover:text-brand-600 transition opacity-0 group-hover:opacity-100"></i>
                        </h3>
                        <p class="text-xs sm:text-sm text-slate-600 line-clamp-2 sm:line-clamp-3 mb-5 sm:mb-6 leading-relaxed font-normal">${tpl.description}</p>
                        
                        <div class="flex items-center gap-2.5 sm:gap-3.5 mt-auto pt-3.5 sm:pt-4 border-t border-slate-100">
                            <button onclick="event.stopPropagation(); navigate('template-detail', {id: '${tpl.id}'})" class="flex-[0.42] sm:flex-1 py-2.5 sm:py-3 px-2 sm:px-4 bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs sm:text-sm font-extrabold hover:bg-slate-100 hover:text-brand-600 active:scale-95 transition flex items-center justify-center gap-1.5"><i class="fa-regular fa-eye text-brand-600 text-sm"></i> Lihat Detail</button>
                            <button onclick="event.stopPropagation(); navigate('order', {id: '${tpl.id}'})" class="flex-[0.58] sm:flex-1 py-2.5 sm:py-3 px-2 sm:px-4 bg-gradient-to-r from-brand-600 to-blue-600 text-white rounded-xl text-xs sm:text-sm font-black hover:from-brand-700 hover:to-blue-700 active:scale-95 transition flex items-center justify-center gap-1.5 shadow-md shadow-brand-500/20"><i class="fa-solid fa-cart-shopping text-xs sm:text-sm"></i> Pilih &amp; Beli</button>
                        </div>
                    </div>
                </div>
            `,

            pricingCard: (pkg, isMobile = false) => `
                <div class="bg-white rounded-2xl border ${pkg.highlight ? 'border-brand-500 shadow-xl relative z-10 ' + (isMobile ? '' : 'lg:scale-105') : 'border-slate-200 shadow-sm'} p-6 lg:p-7 flex flex-col h-full transition duration-300 relative overflow-hidden">
                    ${pkg.highlight ? '<div class="bg-gradient-to-r from-brand-600 to-blue-500 text-white px-3.5 py-1 rounded-full text-xs font-extrabold shadow-sm uppercase tracking-wider self-start mb-3 inline-block">⭐ Rekomendasi Terpopuler</div>' : '<div class="h-1 mb-3"></div>'}
                    <h3 class="text-2xl font-extrabold text-slate-900 mb-2">${pkg.name}</h3>
                    <p class="text-sm text-slate-500 font-medium mb-6 min-h-[40px] border-b border-slate-100 pb-4">${pkg.target}</p>
                    
                    <div class="mb-6 border-b border-slate-100 pb-6">
                        <span class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Mulai dari</span>
                        <div class="flex items-baseline flex-wrap gap-x-1">
                            <span class="text-lg font-extrabold text-slate-800">${CONFIG.defaultCurrency}</span>
                            <span class="text-2xl sm:text-4xl md:text-2xl lg:text-3xl xl:text-4xl font-black text-slate-900 tracking-tight leading-none">${pkg.price}</span>
                        </div>
                        <p class="text-[11px] text-slate-400 mt-2 font-medium leading-normal">Total final dihitung di order page sesuai domain & template.</p>
                    </div>

                    <ul class="space-y-3.5 mb-8 flex-grow text-sm text-slate-700">
                        ${pkg.features.map(f => `<li class="flex items-start"><i class="fa-solid fa-circle-check text-green-500 mt-1 mr-3 text-base flex-shrink-0"></i><span class="leading-relaxed font-medium">${f}</span></li>`).join('')}
                    </ul>
                    <button onclick="navigate('templates')" class="w-full py-3.5 xl:py-4 px-4 rounded-xl font-bold text-sm xl:text-base text-center transition active:scale-[0.98] ${pkg.highlight ? 'bg-brand-600 text-white hover:bg-brand-700 shadow-lg shadow-brand-500/30' : 'bg-slate-900 text-white hover:bg-slate-800 shadow-md'}">Pilih Template <i class="fa-solid fa-arrow-right ml-1 xl:ml-2 text-xs xl:text-sm"></i></button>
                </div>
            `
        };

        const pages = {
            home: () => `
                <!-- HERO SECTION (Interactive Customizable Carousel with Floating Micro-UI & Domain Search) -->
                <section class="relative overflow-hidden py-10 md:py-16 lg:py-20 bg-dot-pattern border-b border-slate-200/80">
                    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        
                        <!-- Grid 2 Kolom (Tumpuk di HP, Sejajar di Desktop) -->
                        <div class="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
                            
                            <!-- KOLOM KIRI: Konten Teks & CTA (7 dari 12 kolom di Desktop) -->
                            <div class="lg:col-span-7 flex flex-col items-start text-left">
                                
                                <!-- Wrapper yang dianimasikan saat ganti slide -->
                                <div id="hero-text-wrapper" class="slide-fade slide-visible w-full">
                                    
                                    <!-- Headline Utama dengan Highlight Dinamis -->
                                    <h1 class="font-extrabold tracking-tight text-slate-900 text-[clamp(2.1rem,4.2vw+0.5rem,3.75rem)] leading-[1.15] mb-6">
                                        <span id="slide-title-start">Kembangkan bisnis UMKM dan ekspor dengan</span>
                                        <span class="relative inline-block mx-1">
                                            <!-- Garis stabilo di belakang teks -->
                                            <span id="slide-highlight-bg" class="absolute bottom-1 left-0 -z-10 h-3.5 sm:h-4 w-full bg-amber-300/80 rounded-sm"></span>
                                            <span id="slide-title-highlight" class="italic font-sans font-black text-slate-900">website</span>
                                        </span>
                                        <span id="slide-title-end">yang siap pakai.</span>
                                    </h1>

                                    <!-- Harga / Sub-info Event -->
                                    <div class="flex flex-wrap items-baseline gap-2 sm:gap-3 mb-8">
                                        <span id="slide-price-label" class="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-slate-500">PAKET LENGKAP SETARA</span>
                                        <span id="slide-price-main" class="text-2xl sm:text-4xl font-black text-brand-700">Rp112.500</span>
                                        <span id="slide-price-period" class="text-sm sm:text-base font-semibold text-slate-600">/bulan (Paket Rp1,35 Jt/thn)</span>
                                        <span id="slide-price-strike" class="text-sm sm:text-base text-slate-400 line-through"></span>
                                    </div>
                                </div>

                                <!-- Area CTA / Form Pencarian Domain (Responsif di HP) -->
                                <div id="slide-cta-container" class="w-full max-w-xl mb-8">
                                    <form id="cta-domain-form" onsubmit="handleHeroDomainSubmit(event)" class="flex flex-col sm:flex-row gap-3 w-full">
                                        <div class="relative flex-1">
                                            <div class="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none text-slate-400 text-sm">
                                                <i class="fa-solid fa-globe"></i>
                                            </div>
                                            <input
                                                id="domain-input"
                                                type="text"
                                                placeholder="ketik nama domain bisnis kamu..."
                                                autocomplete="off"
                                                class="w-full rounded-full border border-slate-300 bg-white pl-12 pr-5 py-4 text-sm sm:text-base text-slate-800 shadow-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 font-medium placeholder:text-slate-400"
                                            />
                                        </div>
                                        <button
                                            id="hero-cta-button"
                                            type="submit"
                                            class="inline-flex items-center justify-center gap-3 rounded-full bg-brand-600 hover:bg-brand-700 active:scale-[0.98] px-7 py-4 text-sm sm:text-base font-extrabold text-white shadow-lg shadow-brand-600/25 transition-all duration-200 shrink-0"
                                        >
                                            <span id="cta-button-text">Cari Domain</span>
                                            <span id="cta-button-arrow" class="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-900 text-xs font-black shadow-xs">→</span>
                                        </button>
                                    </form>
                                    <!-- Guarantees under CTA -->
                                    <div class="mt-3.5 flex flex-wrap items-center gap-y-1 gap-x-5 text-xs text-slate-500 font-semibold">
                                        <span class="flex items-center gap-1.5"><i class="fa-solid fa-circle-check text-emerald-500"></i> Domain &amp; Hosting Resmi</span>
                                        <span class="flex items-center gap-1.5"><i class="fa-solid fa-circle-check text-emerald-500"></i> Siap Pakai 3-10 Hari</span>
                                        <span class="flex items-center gap-1.5"><i class="fa-solid fa-circle-check text-emerald-500"></i> Bimbingan Support Lengkap</span>
                                    </div>
                                </div>

                                <!-- Indikator Slide (01 / 03) + Tombol Klik Manual -->
                                <div class="flex items-center gap-3">
                                    <div id="slide-dots" class="flex items-center gap-2">
                                        <!-- Di-render otomatis via JS -->
                                    </div>
                                    <span id="slide-counter" class="ml-2 text-xs font-extrabold tracking-widest text-slate-500">
                                        01 / 03
                                    </span>
                                </div>

                            </div>

                            <!-- KOLOM KANAN: Visual Berlapis & Floating Micro-UI (5 dari 12 kolom di Desktop) -->
                            <div class="lg:col-span-5 flex justify-center">
                                <!-- Kontainer ber-aspect-ratio tetap agar skala di HP & Desktop selalu presisi -->
                                <div id="hero-visual-wrapper" class="slide-fade slide-visible relative w-full max-w-[340px] sm:max-w-[420px] lg:max-w-[460px] aspect-square flex items-end justify-center">
                                    
                                    <!-- Lingkaran Aksen Belakang (Warna berubah sesuai tema slide) -->
                                    <div
                                        id="visual-circle-bg"
                                        class="absolute inset-x-[10%] bottom-[6%] aspect-square rounded-full bg-gradient-to-tr from-brand-600 via-blue-500 to-amber-400 transition-colors duration-500 shadow-inner"
                                    ></div>

                                    <!-- Gambar Subjek / Produk Utama (Cutout PNG/WebP) -->
                                    <img
                                        id="visual-main-img"
                                        src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80"
                                        alt="Hero Visual HatiTiga"
                                        class="relative z-10 h-[86%] w-[78%] object-cover object-top rounded-full shadow-2xl border-4 border-white/90"
                                    />

                                    <!-- FLOATING CARD 1: Kiri Atas (Search / Promo Tag) -->
                                    <div class="animate-float-1 absolute top-[6%] left-[0%] sm:left-[-4%] z-20 rounded-xl bg-white/95 backdrop-blur-sm p-2.5 sm:p-3.5 shadow-lg border border-slate-100 max-w-[180px] sm:max-w-[220px]">
                                        <div class="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[10px] sm:text-xs font-bold text-slate-700 mb-2">
                                            <span id="card-1-icon">🔍</span>
                                            <span id="card-1-text" class="truncate font-bold">Pencarian #1 di Google</span>
                                        </div>
                                        <div class="space-y-1.5 px-1">
                                            <div class="h-1.5 w-3/4 rounded bg-brand-200"></div>
                                            <div class="h-1.5 w-1/2 rounded bg-slate-200"></div>
                                        </div>
                                    </div>

                                    <!-- FLOATING CARD 2: Kanan Atas (Review / Rating) -->
                                    <div class="animate-float-2 absolute top-[18%] right-[-2%] sm:right-[-6%] z-20 rounded-xl bg-white/95 backdrop-blur-sm px-3 py-2 sm:px-4 sm:py-3 shadow-lg border border-slate-100">
                                        <div class="flex items-center gap-2">
                                            <div class="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-amber-100 flex items-center justify-center text-xs font-black text-amber-700">★</div>
                                            <div class="text-amber-400 text-xs sm:text-sm tracking-tight font-black">★★★★★</div>
                                        </div>
                                        <p id="card-2-text" class="mt-1 text-[11px] sm:text-xs font-extrabold text-slate-800">
                                            20k+ Review Positif UMKM
                                        </p>
                                    </div>

                                    <!-- FLOATING CARD 3: Kanan Bawah (Grafik / Statistik) -->
                                    <div class="animate-float-3 absolute bottom-[4%] right-[4%] sm:right-[2%] z-20 rounded-xl bg-white/95 backdrop-blur-sm p-3 sm:p-4 shadow-xl border border-slate-100 w-[155px] sm:w-[190px]">
                                        <p id="card-3-title" class="text-[11px] sm:text-xs font-extrabold text-slate-800 mb-2">
                                            Peningkatan Traffic &amp; SEO
                                        </p>
                                        <!-- Grafik SVG Ringan (Tanpa Gambar Eksternal) -->
                                        <svg viewBox="0 0 120 45" class="w-full h-auto overflow-visible">
                                            <defs>
                                                <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.35"/>
                                                    <stop offset="100%" stop-color="#3b82f6" stop-opacity="0.0"/>
                                                </linearGradient>
                                            </defs>
                                            <path d="M5 38 Q 25 35, 40 25 T 75 20 T 115 6 L 115 45 L 5 45 Z" fill="url(#chartGrad)" />
                                            <path d="M5 38 Q 25 35, 40 25 T 75 20 T 115 6" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linecap="round" />
                                            <circle cx="40" cy="25" r="3.5" fill="#f59e0b" />
                                            <circle cx="88" cy="14" r="3.5" fill="#f59e0b" />
                                        </svg>
                                    </div>

                                </div>
                            </div>

                        </div>
                    </div>
                </section>

                <!-- Trust Section Banner -->
                <section class="py-8 bg-white border-b border-slate-200 relative z-10 shadow-sm">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="flex flex-wrap justify-center items-center gap-6 sm:gap-10 md:gap-14 text-center">
                            ${[
                    { icon: "fa-magnifying-glass", t: "SEO Friendly" },
                    { icon: "fa-mobile-screen", t: "Mobile Responsive" },
                    { icon: "fa-rocket", t: "Fast Loading" },
                    { icon: "fa-server", t: "Domain & Hosting" },
                    { icon: "fa-pen-to-square", t: "Bisa Custom Konten" },
                    { icon: "fa-box-open", t: "Support Katalog" },
                    { icon: "fa-google", t: "Google Search Ready" }
                ].map(item => `
                                <div class="flex items-center gap-2.5 opacity-75 hover:opacity-100 transition duration-300 group cursor-default">
                                    <div class="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-600 group-hover:text-brand-600 group-hover:border-brand-100 group-hover:bg-brand-50/60 transition-all shadow-sm">
                                        <i class="fa-solid ${item.icon} text-sm"></i>
                                    </div>
                                    <span class="text-xs font-bold text-slate-700 uppercase tracking-wider">${item.t}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </section>

                <!-- Featured Templates -->
                <section class="py-16 md:py-24 bg-slate-50">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="flex flex-col md:flex-row justify-between items-end mb-12 gap-6">
                            <div class="max-w-3xl">
                                <div class="flex items-center gap-3 mb-5">
                                    <div class="w-8 h-[2px] bg-brand-500"></div>
                                    <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">01 &middot; Koleksi Desain</span>
                                </div>
                                <h2 class="text-4xl md:text-5xl font-black text-slate-900 leading-[1.2] md:leading-[1.15] tracking-tight">
                                    Koleksi <span class="bg-brand-600 text-white italic font-bold px-2 inline-block -skew-x-2">desain terkurasi</span> untuk UMKM &amp; eksportir.
                                </h2>
                            </div>
                            <button onclick="navigate('templates')" class="hidden md:inline-flex items-center px-6 py-3.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 hover:bg-slate-50 transition whitespace-nowrap shadow-sm mb-2 md:mb-1">Lihat Semua Desain <i class="fa-solid fa-arrow-right ml-2"></i></button>
                        </div>
                        <!-- Responsive Layout: Horizontal Swipe Carousel on HP & 2-Column Grid on Desktop -->
                        <div class="flex md:grid md:grid-cols-2 gap-4 sm:gap-6 md:gap-10 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-4 md:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
                            ${DB.templates.filter(t => t.status === 'published').slice(0, 4).map(tpl => `
                                <div class="w-[82vw] max-w-[320px] sm:max-w-none sm:w-auto flex-shrink-0 md:flex-shrink md:w-auto snap-center sm:snap-start h-auto">
                                    ${components.templateCard(tpl)}
                                </div>
                            `).join('')}
                        </div>
                        
                        <!-- Mobile Swipe Indicator & CTA Footer -->
                        <div class="mt-6 text-center md:hidden flex flex-col items-center gap-3">
                            <div class="inline-flex items-center justify-center gap-2 text-[11px] font-extrabold text-slate-500 bg-slate-200/60 px-3 py-1.5 rounded-full uppercase tracking-wider">
                                <i class="fa-solid fa-arrows-left-right text-brand-600 animate-pulse"></i> Geser samping untuk lainnya
                            </div>
                            <button onclick="navigate('templates')" class="w-full py-3.5 bg-slate-900 text-white shadow-lg rounded-xl font-black text-sm hover:bg-slate-800 active:scale-95 transition flex items-center justify-center gap-2">Lihat Semua Koleksi Desain <i class="fa-solid fa-arrow-right text-xs"></i></button>
                        </div>
                    </div>
                </section>

                <!-- Template Categories -->
                <section class="py-16 md:py-24 bg-white border-b border-slate-100">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="max-w-3xl mb-10 sm:mb-14">
                            <div class="flex items-center gap-3 mb-4 sm:mb-5">
                                <div class="w-8 h-[2px] bg-brand-500"></div>
                                <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">02 &middot; Kategori Bisnis</span>
                            </div>
                            <h2 class="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 leading-[1.2] md:leading-[1.15] tracking-tight mb-3 sm:mb-4">
                                Dikelompokkan khusus untuk <span class="bg-brand-600 text-white italic font-bold px-2 inline-block -skew-x-2">sektor industri</span> Anda.
                            </h2>
                            <p class="text-slate-600 text-sm sm:text-lg leading-relaxed">Setiap bisnis punya kebutuhan, fitur, dan nuansa visual berbeda. Pilih kategori industri di bawah ini untuk melihat koleksi template yang telah disesuaikan secara khusus.</p>
                        </div>
                        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                            ${categoryCards.map(cat => `
                                <div onclick="appState.filter.category='${cat.name}'; navigate('templates')" class="group cursor-pointer bg-slate-50 border border-slate-200/80 rounded-2xl p-4 sm:p-6 text-center hover:bg-brand-600 hover:border-brand-600 hover:shadow-lg transition-all duration-300 flex flex-col items-center justify-between h-full">
                                    <div>
                                        <div class="w-12 h-12 sm:w-16 sm:h-16 mx-auto bg-white rounded-xl sm:rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center text-xl sm:text-3xl text-brand-600 mb-3 sm:mb-5 group-hover:scale-110 group-hover:border-transparent transition-all">
                                            <i class="fa-solid ${cat.icon}"></i>
                                        </div>
                                        <h4 class="font-black text-slate-900 text-sm sm:text-lg mb-1 sm:mb-2 group-hover:text-white transition-colors leading-tight">${cat.name}</h4>
                                        <p class="text-slate-500 text-[11px] sm:text-sm group-hover:text-brand-100 transition-colors leading-relaxed line-clamp-2 sm:line-clamp-none">${cat.desc}</p>
                                    </div>
                                    <div class="mt-3 sm:mt-4">
                                        <span class="text-[10px] sm:text-xs font-bold text-brand-600 lg:opacity-0 group-hover:opacity-100 group-hover:text-white transition-all uppercase tracking-wider inline-flex items-center">Lihat <span class="hidden sm:inline">&nbsp;Template</span> <i class="fa-solid fa-arrow-right ml-1 text-[9px] sm:text-xs"></i></span>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </section>

                <!-- Problem Section -->
                <section class="py-16 md:py-24 bg-slate-50">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="max-w-3xl mb-12 sm:mb-16">
                            <div class="flex items-center gap-3 mb-4 sm:mb-5">
                                <div class="w-8 h-[2px] bg-red-500"></div>
                                <span class="text-red-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">03 &middot; Identifikasi Masalah</span>
                            </div>
                            <h2 class="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 leading-[1.2] md:leading-[1.15] tracking-tight mb-4">
                                Tantangan bisnis lokal saat mencoba <span class="bg-red-600 text-white italic font-bold px-2 inline-block -skew-x-2">menembus pasar global</span>.
                            </h2>
                            <p class="text-slate-600 text-sm sm:text-lg leading-relaxed">Menembus pasar internasional membutuhkan lebih dari sekadar kualitas produk yang bagus. Kredibilitas digital profesional di mata pembeli asing dan trust adalah penentuan utamanya.</p>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            ${[
                    { title: "Importir Cari via Google", desc: "Importir luar negeri lebih sering mencari supplier melalui Google, bukan hanya sosmed.", icon: "fa-magnifying-glass-location" },
                    { title: "IG & WA Belum Cukup", desc: "Instagram & WhatsApp saja belum cukup membangun kepercayaan pembeli internasional.", icon: "fa-instagram" },
                    { title: "UMKM Tanpa Web", desc: "Banyak bisnis UMKM potensial terhambat karena belum memiliki profil digital profesional.", icon: "fa-globe" },
                    { title: "Web Custom Mahal", desc: "Membangun website custom dari nol seringkali butuh biaya mahal dan waktu yang sangat lama.", icon: "fa-money-bill-trend-up" }
                ].map(p => `
                                <div class="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 hover:-translate-y-1 transition duration-300">
                                    <div class="w-14 h-14 bg-red-50 text-red-500 rounded-xl flex items-center justify-center text-2xl mb-6 shadow-inner"><i class="fa-solid ${p.icon}"></i></div>
                                    <h4 class="text-xl font-bold text-slate-900 mb-3">${p.title}</h4>
                                    <p class="text-slate-600 text-sm leading-relaxed">${p.desc}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </section>

                <!-- Solution Section -->
                <section class="py-16 md:py-24 bg-slate-900 text-white relative overflow-hidden">
                    <div class="absolute top-0 right-0 -mr-20 -mt-20 w-[500px] h-[500px] bg-brand-600 rounded-full blur-[100px] opacity-20"></div>
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-10 md:gap-16 items-center">
                            <div class="max-w-2xl">
                                <div class="flex items-center gap-3 mb-4 sm:mb-5">
                                    <div class="w-8 h-[2px] bg-brand-400"></div>
                                    <span class="text-brand-400 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">04 &middot; Solusi HatiTiga</span>
                                </div>
                                <h2 class="text-3xl sm:text-4xl md:text-5xl font-black mb-6 leading-[1.2] md:leading-[1.15] tracking-tight text-white">
                                    Miliki website profesional ekspor <span class="bg-brand-600 text-white italic font-bold px-2 inline-block -skew-x-2 border border-brand-400/30">tanpa mulai dari nol</span>.
                                </h2>
                                <p class="text-slate-300 mb-10 text-sm sm:text-lg leading-relaxed">Kami memangkas waktu, tenaga, dan biaya pengembangan mahal dengan 5 arsitektur template spesialis Ekspor, Korporat, Kafe, Agrikultur, dan Toko Online yang siap dikustomisasi sesuai identitas bisnis Anda.</p>
                                
                                <ul class="space-y-6">
                                    ${[
                    { t: "5 Arsitektur Spesialis Industri", d: "Dirancang khusus untuk alur B2B ekspor, profil korporat, kuliner, dan toko online UMKM." },
                    { t: "Bebas Kustomisasi", d: "Bisa custom warna, font, gambar, logo, produk, dan konten sesuai brand." },
                    { t: "Terjangkau & Cepat", d: "Harga jauh lebih bersahabat dan selesai dalam hitungan hari, bukan bulan." },
                    { t: "Cocok untuk Berbagai Bisnis", d: "Mulai dari eksportir, UMKM, company profile, hingga online shop." }
                ].map(s => `
                                        <li class="flex items-start">
                                            <div class="w-8 h-8 rounded-full bg-brand-500/20 text-brand-400 flex items-center justify-center mr-4 flex-shrink-0 mt-1 border border-brand-500/30"><i class="fa-solid fa-check text-sm"></i></div>
                                            <div>
                                                <h4 class="font-bold text-lg text-white mb-1">${s.t}</h4>
                                                <p class="text-slate-400 text-sm leading-relaxed">${s.d}</p>
                                            </div>
                                        </li>
                                    `).join('')}
                                </ul>
                            </div>
                            <div class="relative lg:pl-10">
                                <div class="aspect-square w-full max-w-md mx-auto relative">
                                    <div class="absolute inset-0 border-2 border-brand-500/30 rounded-full animate-ping opacity-20"></div>
                                    <div class="w-full h-full bg-slate-800 rounded-3xl p-6 border border-slate-700 shadow-2xl flex flex-col relative z-10">
                                        <div class="flex gap-2 mb-6">
                                            <div class="w-3 h-3 rounded-full bg-red-500"></div><div class="w-3 h-3 rounded-full bg-yellow-500"></div><div class="w-3 h-3 rounded-full bg-green-500"></div>
                                        </div>
                                        <div class="flex-grow bg-slate-900 rounded-xl border border-slate-700 relative overflow-hidden flex items-center justify-center">
                                             <div class="text-center p-4">
                                                 <i class="fa-solid fa-wand-magic-sparkles text-5xl text-brand-400 mb-4"></i>
                                                 <h4 class="font-bold text-white text-lg">Website Builder Magic</h4>
                                                 <p class="text-slate-400 text-xs mt-2">Template siap diisi dengan konten Anda</p>
                                             </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <!-- How It Works Stepper -->
                <section class="py-16 md:py-24 bg-white border-t border-slate-100">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="max-w-3xl mb-12 md:mb-20">
                            <div class="flex items-center gap-3 mb-4 sm:mb-5">
                                <div class="w-8 h-[2px] bg-emerald-500"></div>
                                <span class="text-emerald-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">05 &middot; Alur &amp; Cara Kerja</span>
                            </div>
                            <h2 class="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 leading-[1.2] md:leading-[1.15] tracking-tight mb-4">
                                Proses peluncuran website sederhana <span class="bg-emerald-600 text-white italic font-bold px-2 inline-block -skew-x-2">tanpa pusing &amp; ribet</span>.
                            </h2>
                            <p class="text-slate-600 text-sm sm:text-lg leading-relaxed">Anda tidak perlu paham bahasa teknis coding, konfigurasi server, ataupun desain dari awal. Cukup ikuti 5 alur praktis di bawah ini dan website komersial Anda siap online.</p>
                        </div>
                        
                        <div class="relative max-w-5xl mx-auto">
                            <!-- Connecting Line -->
                            <div class="hidden lg:block absolute top-10 left-[10%] right-[10%] h-1 bg-slate-100 z-0 rounded-full"></div>
                            <div class="lg:hidden absolute top-10 bottom-10 left-1/2 w-1 -ml-0.5 bg-slate-100 z-0 rounded-full"></div>
                            <div class="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 md:gap-10 text-center relative z-10">
                                ${[
                    { s: "1", t: "Pilih Domain", d: "Tentukan alamat website (.com/.id) bisnis Anda." },
                    { s: "2", t: "Pilih Template", d: "Eksplorasi katalog dan pilih desain yang sesuai." },
                    { s: "3", t: "Pilih Hosting", d: "Tentukan paket layanan sesuai kapasitas yang dibutuhkan." },
                    { s: "4", t: "Bayar", d: "Lakukan pembayaran aman untuk memulai proyek." },
                    { s: "5", t: "Dikustomisasi", d: "Tim kami menyulap template menjadi web bisnis Anda." }
                ].map((step, idx) => `
                                    <div class="flex flex-col items-center">
                                        <div class="w-20 h-20 bg-white border-4 ${idx === 4 ? 'border-brand-500 bg-brand-50' : 'border-slate-100'} text-${idx === 4 ? 'brand-600' : 'slate-400'} rounded-full flex items-center justify-center text-2xl font-black shadow-sm mb-5 z-10">
                                            ${idx === 4 ? '<i class="fa-solid fa-flag-checkered"></i>' : step.s}
                                        </div>
                                        <h4 class="font-bold text-slate-900 mb-2 text-lg">${step.t}</h4>
                                        <p class="text-sm text-slate-500 leading-relaxed">${step.d}</p>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                </section>

                <!-- Why Choose Us -->
                <section class="py-16 md:py-24 bg-brand-50 border-y border-brand-100">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                            <div class="order-2 lg:order-1 relative">
                                <!-- Abstract Composition -->
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                                    <div class="bg-white p-6 rounded-3xl shadow-lg transform sm:translate-y-8">
                                        <div class="w-12 h-12 bg-green-100 text-green-600 rounded-xl flex items-center justify-center text-xl mb-4"><i class="fa-solid fa-bolt"></i></div>
                                        <h4 class="font-bold text-slate-900 mb-2">Lebih Cepat</h4>
                                        <p class="text-xs text-slate-500">Website live dalam 3-10 hari tanpa coding dari awal.</p>
                                    </div>
                                    <div class="bg-white p-6 rounded-3xl shadow-lg">
                                        <div class="w-12 h-12 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center text-xl mb-4"><i class="fa-solid fa-wallet"></i></div>
                                        <h4 class="font-bold text-slate-900 mb-2">Lebih Hemat</h4>
                                        <p class="text-xs text-slate-500">Harga masuk akal untuk UMKM dengan kualitas enterprise.</p>
                                    </div>
                                    <div class="bg-white p-6 rounded-3xl shadow-lg transform sm:translate-y-8">
                                        <div class="w-12 h-12 bg-purple-100 text-purple-600 rounded-xl flex items-center justify-center text-xl mb-4"><i class="fa-solid fa-palette"></i></div>
                                        <h4 class="font-bold text-slate-900 mb-2">Desain Terkurasi</h4>
                                        <p class="text-xs text-slate-500">Arsitektur halaman yang cepat dimuat dan dioptimasi untuk konversi.</p>
                                    </div>
                                    <div class="bg-white p-6 rounded-3xl shadow-lg">
                                        <div class="w-12 h-12 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center text-xl mb-4"><i class="fa-solid fa-headset"></i></div>
                                        <h4 class="font-bold text-slate-900 mb-2">Support Penuh</h4>
                                        <p class="text-xs text-slate-500">Dibantu sampai website siap tayang & tutorial CMS.</p>
                                    </div>
                                </div>
                            </div>
                            <div class="order-1 lg:order-2">
                                <h2 class="text-3xl md:text-4xl font-black text-slate-900 mb-6 leading-tight">Partner Digital Anda Menjangkau Pembeli Luar Negeri</h2>
                                <p class="text-lg text-slate-600 mb-8 leading-relaxed">Kami mengerti bahwa membangun website dari nol itu mahal dan melelahkan. HatiTiga hadir menawarkan "jalan pintas" dengan menyediakan framework desain siap pakai yang bisa disesuaikan penuh dengan identitas brand Anda.</p>
                                <button onclick="openWhatsApp('Halo HatiTiga, saya butuh bantuan untuk memilih website yang cocok.')" class="px-8 py-4 bg-slate-900 text-white rounded-xl font-bold text-lg hover:bg-slate-800 transition shadow-lg">Ngobrol dengan Konsultan Kami</button>
                            </div>
                        </div>
                    </div>
                </section>


                <!-- Pricing Preview -->
                <section id="pricing-section" class="py-16 md:py-24 bg-slate-50 border-t border-slate-200/60">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="text-center mb-10 sm:mb-16">
                            <h2 class="text-3xl sm:text-4xl font-black text-slate-900 mb-4">Paket Website Tahunan</h2>
                            <p class="text-slate-600 max-w-2xl mx-auto text-base sm:text-lg">Pilih durasi paket yang sesuai. Sudah termasuk domain, hosting, template bebas pilih, SSL, dashboard, dan support.</p>
                        </div>

                        <!-- Desktop Layout: 3-Column Comparative Grid -->
                        <div class="hidden md:grid md:grid-cols-3 gap-6 xl:gap-8 max-w-6xl mx-auto">
                            ${DB.pricing.map(pkg => components.pricingCard(pkg, false)).join('')}
                        </div>

                        <!-- Mobile Smartphone Exclusive Layout: Interactive Tab Switcher & Single Card Navigation -->
                        <div class="md:hidden max-w-sm mx-auto">
                            <!-- Segmented Pill Tabs -->
                            <div class="mb-6 bg-slate-200/80 p-1.5 rounded-2xl flex items-center shadow-inner border border-slate-300/50">
                                ${DB.pricing.map((pkg, idx) => `
                                    <button onclick="switchMobilePricing(${idx})" id="mob-pricing-btn-${idx}" class="flex-1 py-2.5 px-2 rounded-xl text-xs font-extrabold transition-all duration-300 flex flex-col items-center justify-center gap-0.5 ${idx === 1 ? 'bg-white text-slate-900 shadow-md scale-100' : 'text-slate-600 hover:text-slate-900'}">
                                        <span>${pkg.name.replace('Paket ', '')}</span>
                                        ${pkg.highlight ? '<span class="text-[9px] bg-brand-500 text-white px-1.5 py-0.5 rounded-full uppercase tracking-wider font-bold">Favorit</span>' : ''}
                                    </button>
                                `).join('')}
                            </div>

                            <!-- Display Selected Package Card Only (idx 1 / 2 Tahun default) -->
                            <div class="relative min-h-[480px]">
                                ${DB.pricing.map((pkg, idx) => `
                                    <div id="mob-pricing-card-${idx}" class="transition-all duration-300 ${idx === 1 ? 'block' : 'hidden'}">
                                        ${components.pricingCard(pkg, true)}
                                    </div>
                                `).join('')}
                            </div>

                            <!-- Mobile Quick Footer Controls -->
                            <div class="flex justify-between items-center mt-6 pt-2">
                                <button onclick="navigateMobilePricing(-1)" class="px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 active:scale-95 transition-all flex items-center gap-2">
                                    <i class="fa-solid fa-arrow-left text-slate-400"></i> Paket Sebelumnya
                                </button>
                                <span id="mob-pricing-indicator" class="text-xs font-extrabold text-slate-500">2 dari 3</span>
                                <button onclick="navigateMobilePricing(1)" class="px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 active:scale-95 transition-all flex items-center gap-2">
                                    Paket Berikutnya <i class="fa-solid fa-arrow-right text-slate-400"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                <!-- Final CTA -->
                <section class="py-16 md:py-24 bg-slate-900 text-center px-4 relative overflow-hidden">
                    <div class="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20"></div>
                    <div class="relative z-10 max-w-3xl mx-auto">
                        <h2 class="text-4xl md:text-5xl font-black text-white mb-6">Mulai Bangun Website Bisnis Anda Hari Ini</h2>
                        <p class="text-slate-300 mb-10 text-xl leading-relaxed">Jangan biarkan pembeli internasional lari ke kompetitor karena bisnis Anda tidak memiliki jejak digital yang profesional.</p>
                        <div class="flex flex-col sm:flex-row justify-center gap-4">
                            <button onclick="navigate('templates')" class="px-10 py-5 bg-brand-600 text-white rounded-2xl font-bold text-lg hover:bg-brand-700 transition shadow-[0_10px_30px_rgba(37,99,235,0.4)]">Lihat Template Sekarang</button>
                            <button onclick="openWhatsApp('Halo HatiTiga, mari mulai bangun website untuk bisnis saya.')" class="px-10 py-5 bg-white text-slate-900 rounded-2xl font-bold text-lg hover:bg-slate-100 transition shadow-lg"><i class="fa-brands fa-whatsapp text-green-500 mr-2 text-xl"></i> Konsultasi Sekarang</button>
                        </div>
                    </div>
                </section>
            `,

            templates: () => {
                const query = (appState.filter.search || '').toLowerCase();
                const catFilter = appState.filter.category || 'Semua';
                const styleFilter = appState.filter.style || '';

                let activeFilterCount = 0;
                if (catFilter && catFilter !== 'Semua') activeFilterCount++;
                if (styleFilter && styleFilter !== '') activeFilterCount++;
                if (appState.filter.search && appState.filter.search.trim() !== '') activeFilterCount++;

                let filteredTemplates = DB.templates.filter(tpl => {
                    if (tpl.status !== 'published') return false;
                    const matchSearch = tpl.name.toLowerCase().includes(query) || tpl.description.toLowerCase().includes(query);
                    const matchCat = catFilter === 'Semua' || tpl.category === catFilter;
                    const matchStyle = styleFilter === '' || tpl.style === styleFilter;
                    return matchSearch && matchCat && matchStyle;
                });

                // Sorting logic
                const sortMode = appState.filter.sort || 'populer';
                filteredTemplates.sort((a, b) => {
                    if (sortMode === 'nama-asc') return a.name.localeCompare(b.name);
                    if (sortMode === 'terbaru') return (b.id.includes('brew') || b.id.includes('export') ? 1 : 0) - (a.id.includes('brew') || a.id.includes('export') ? 1 : 0);
                    return (b.badges && (b.badges.includes('Popular') || b.badges.includes('Best for Store')) ? 1 : -1);
                });

                return `
                <!-- Header Katalog (Koleksi Desain Style) -->
                <div class="bg-white border-b border-slate-200 py-10 sm:py-14 shadow-2xs relative z-10">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="max-w-3xl">
                            <div class="flex items-center gap-3 mb-4 sm:mb-5">
                                <div class="w-8 h-[2px] bg-brand-500"></div>
                                <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">01 &middot; Katalog Template</span>
                            </div>
                            <h1 class="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 leading-[1.2] md:leading-[1.15] tracking-tight mb-4">
                                Pilih desain website <span class="bg-brand-600 text-white italic font-bold px-2.5 inline-block -skew-x-2">siap pakai</span> untuk bisnis Anda.
                            </h1>
                            <p class="text-base sm:text-lg text-slate-600 leading-relaxed">Pilih desain foundation untuk web Anda. Tim kami akan menyesuaikan warna, font, logo, serta memasukkan seluruh konten produk bisnis Anda ke dalamnya.</p>
                        </div>
                    </div>
                </div>

                <div class="bg-slate-50 min-h-screen">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex flex-col lg:flex-row gap-8 lg:gap-10 items-start">
                        
                        <!-- Desktop Sidebar Filters (Hidden on Mobile) -->
                        <aside class="hidden lg:block w-72 flex-shrink-0 space-y-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm sticky top-28 z-20">
                            <div>
                                <h3 class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Pencarian</h3>
                                <div class="relative">
                                    <input type="text" id="filter-search" value="${appState.filter.search || ''}" placeholder="Ketik kata kunci..." class="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none text-sm transition font-medium">
                                    <i class="fa-solid fa-magnifying-glass absolute left-4 top-3.5 text-slate-400"></i>
                                </div>
                            </div>

                            <div>
                                <h3 class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Kategori Industri</h3>
                                <div class="space-y-2.5 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                                    ${DB.categories.map(cat => `
                                        <label class="flex items-center cursor-pointer group">
                                            <input type="radio" name="filter-cat" value="${cat}" ${catFilter === cat ? 'checked' : ''} class="w-4 h-4 text-brand-600 border-slate-300 focus:ring-brand-500">
                                            <span class="ml-3 text-sm font-medium ${catFilter === cat ? 'text-brand-700 font-bold' : 'text-slate-600 group-hover:text-brand-600'} transition">${cat}</span>
                                        </label>
                                    `).join('')}
                                </div>
                            </div>

                            <div>
                                <h3 class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Gaya Desain</h3>
                                <select id="filter-style" class="w-full border border-slate-300 rounded-xl p-3 text-sm text-slate-700 focus:ring-brand-500 focus:border-brand-500 font-bold bg-white cursor-pointer">
                                    <option value="">Semua Gaya</option>
                                    ${DB.styles.map(style => `
                                        <option value="${style}" ${styleFilter === style ? 'selected' : ''}>${style}</option>
                                    `).join('')}
                                </select>
                            </div>
                            
                            <button onclick="resetAllFilters()" class="w-full py-3 border border-slate-300 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 transition">Reset Filter</button>
                        </aside>

                        <!-- Template Grid & Mobile Filter System -->
                        <div class="flex-grow w-full">
                            
                            <!-- Mobile Exclusive: Sticky Search Bar + Filter Trigger & Horizontal Category Chips -->
                            <div class="sticky top-[64px] sm:top-[70px] z-30 bg-slate-50/95 backdrop-blur-md pt-3 pb-3 mb-6 lg:hidden border-b border-slate-200/70 -mx-4 px-4 sm:-mx-6 sm:px-6 shadow-xs">
                                <div class="flex items-center gap-2.5">
                                    <div class="relative flex-grow">
                                        <input type="text" id="filter-search-mob" value="${appState.filter.search || ''}" placeholder="Cari template impian..." class="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 text-xs font-bold text-slate-800 shadow-2xs outline-none">
                                        <i class="fa-solid fa-magnifying-glass absolute left-3 top-3 text-slate-400 text-xs"></i>
                                    </div>                                    <button type="button" onclick="toggleFilterBottomSheet(true)" class="px-3.5 py-2.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-2xs flex-shrink-0 active:scale-95 transition">
                                        <i class="fa-solid fa-sliders text-brand-600"></i>
                                        <span>Filter</span>
                                        <span id="mobile-filter-badge">${activeFilterCount > 0 ? `<span class="bg-brand-600 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-black">${activeFilterCount}</span>` : ''}</span>
                                    </button>
                                </div>
                                
                                <!-- Kategori Horizontal Scrollable Chips (Pill/Chip under search bar) -->
                                <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pt-3 pb-0.5">
                                    ${DB.categories.map(cat => `
                                        <button type="button" data-cat="${cat}" onclick="selectCategoryChip('${cat}')" class="cat-chip-btn px-3.5 py-1.5 rounded-full text-[11px] font-extrabold transition-all flex-shrink-0 border ${catFilter === cat ? 'bg-brand-600 border-brand-600 text-white shadow-xs scale-[1.02]' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}">
                                            ${cat}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>

                            <!-- Indikator Hasil + Sorting Dropdown -->
                            <div class="mb-6 flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
                                <div class="text-xs sm:text-sm text-slate-600 font-medium">
                                    Menampilkan <span id="template-result-count" class="font-black text-brand-600 text-sm sm:text-base">${filteredTemplates.length}</span> template siap pakai
                                </div>
                                <div class="flex items-center gap-2 self-end sm:self-auto">
                                    <label class="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 whitespace-nowrap"><i class="fa-solid fa-arrow-down-short-wide text-brand-600 mr-1"></i> Urutkan:</label>
                                    <select id="filter-sort-select" onchange="appState.filter.sort = this.value; renderTemplatesGridOnly();" class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 cursor-pointer">
                                        <option value="populer" ${(appState.filter.sort || 'populer') === 'populer' ? 'selected' : ''}>⭐ Terpopuler</option>
                                        <option value="terbaru" ${appState.filter.sort === 'terbaru' ? 'selected' : ''}>🔥 Terbaru &amp; Relevan</option>
                                        <option value="nama-asc" ${appState.filter.sort === 'nama-asc' ? 'selected' : ''}>🔤 Nama (A - Z)</option>
                                    </select>
                                </div>
                            </div>
                            
                            <!-- Card Grid Container (Updated in-place by renderTemplatesGridOnly without page re-render) -->
                            <div id="template-grid-container">
                                <!-- Card Grid: 1-Column Full Width on Mobile -->
                                ${filteredTemplates.length > 0 ? `
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-10">
                                        ${filteredTemplates.map(tpl => components.templateCard(tpl)).join('')}
                                    </div>
                                ` : `
                                    <div class="text-center py-16 md:py-24 bg-white rounded-2xl border border-slate-200 shadow-sm">
                                        <i class="fa-solid fa-box-open text-6xl text-slate-200 mb-4"></i>
                                        <h3 class="text-xl font-bold text-slate-900 mb-2">Template tidak ditemukan</h3>
                                        <p class="text-slate-500">Coba gunakan kata kunci atau pilih kategori yang berbeda.</p>
                                        <button onclick="resetAllFilters()" class="mt-6 px-6 py-2.5 bg-brand-50 border border-brand-200 text-brand-700 font-extrabold rounded-xl hover:bg-brand-100 transition">Reset Semua Filter</button>
                                    </div>
                                `}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Mobile Filter Bottom Sheet Modal -->
                <div id="filter-bottom-sheet" class="fixed inset-0 z-50 pointer-events-none transition-opacity duration-300 opacity-0 flex flex-col justify-end">
                    <div id="filter-sheet-backdrop" onclick="toggleFilterBottomSheet(false)" class="absolute inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-300 opacity-0"></div>
                    <div id="filter-sheet-content" class="relative z-10 bg-white rounded-t-3xl border-t border-slate-200 p-6 shadow-2xl max-h-[85vh] flex flex-col transform translate-y-full transition-transform duration-300 ease-out pointer-events-auto w-full max-w-lg mx-auto font-sans">
                        <div class="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mb-5"></div>
                        <div class="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                            <h3 class="font-black text-slate-900 text-lg flex items-center gap-2"><i class="fa-solid fa-sliders text-brand-600"></i> Filter Katalog</h3>
                            <button type="button" onclick="toggleFilterBottomSheet(false)" class="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm">&times;</button>
                        </div>
                        
                        <div class="overflow-y-auto pr-1 space-y-6 flex-grow custom-scrollbar">
                            <div>
                                <h4 class="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">Kategori Industri</h4>
                                <div class="grid grid-cols-1 gap-2.5">
                                    ${DB.categories.map(cat => `
                                        <label class="flex items-center justify-between p-3.5 rounded-2xl border ${catFilter === cat ? 'bg-brand-50 border-brand-500 font-black text-brand-900 shadow-2xs' : 'bg-slate-50 border-slate-200/80 font-medium text-slate-700'} cursor-pointer transition">
                                            <span class="text-xs sm:text-sm">${cat}</span>
                                            <input type="radio" name="sheet-filter-cat" value="${cat}" ${catFilter === cat ? 'checked' : ''} onchange="appState.filter.category = this.value;" class="w-4 h-4 text-brand-600 border-slate-300 focus:ring-brand-500">
                                        </label>
                                    `).join('')}
                                </div>
                            </div>

                            <div>
                                <h4 class="text-xs font-black text-slate-400 uppercase tracking-widest mb-3">Gaya Desain</h4>
                                <select id="sheet-filter-style" onchange="appState.filter.style = this.value;" class="w-full border border-slate-300 rounded-xl p-3.5 text-xs sm:text-sm font-bold text-slate-800 focus:ring-brand-500 bg-white">
                                    <option value="">Semua Gaya Desain</option>
                                    ${DB.styles.map(style => `
                                        <option value="${style}" ${styleFilter === style ? 'selected' : ''}>${style}</option>
                                    `).join('')}
                                </select>
                            </div>
                        </div>
                        
                        <div class="pt-5 mt-4 border-t border-slate-200 grid grid-cols-2 gap-3 sticky bottom-0 bg-white z-20">
                            <button type="button" onclick="resetAllFilters(); toggleFilterBottomSheet(false);" class="py-3 px-4 rounded-xl border border-slate-300 font-bold text-slate-700 text-xs hover:bg-slate-100 transition text-center">Reset Filter</button>
                            <button type="button" onclick="renderTemplatesGridOnly(); toggleFilterBottomSheet(false);" class="py-3 px-4 rounded-xl bg-brand-600 font-black text-white text-xs hover:bg-brand-700 shadow-md transition text-center flex items-center justify-center gap-1.5"><i class="fa-solid fa-check"></i> Terapkan Filter</button>
                        </div>
                    </div>
                </div>
                `;
            },

            templateDetail: (id) => {
                const tpl = DB.templates.find(t => t.id === id);
                if (!tpl) return `<div class="text-center py-32 text-2xl font-bold text-slate-700 bg-slate-50 min-h-screen">Template tidak ditemukan.</div>`;

                return `
                <div class="bg-slate-50 min-h-screen pb-24 fade-in">
                    <!-- Top Action Bar -->
                    <div class="bg-white border-b border-slate-200 sticky top-20 z-40 shadow-sm">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                            <button onclick="navigate('templates')" class="text-slate-500 hover:text-slate-900 font-bold flex items-center transition"><i class="fa-solid fa-arrow-left mr-2"></i> Kembali ke Pilih Desain</button>
                            <div class="flex gap-3 w-full sm:w-auto">
                                <button onclick="openWhatsApp('Halo, saya tertarik dengan template *${tpl.name}*. Ingin konsultasi dulu.')" class="flex-1 sm:flex-none px-6 py-2.5 border-2 border-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-50 transition whitespace-nowrap"><i class="fa-brands fa-whatsapp text-green-500 mr-2 text-lg"></i> Tanya via WA</button>
                                <button onclick="navigate('order', {id: '${tpl.id}'})" class="flex-1 sm:flex-none px-8 py-2.5 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition shadow-[0_5px_15px_rgba(37,99,235,0.3)] whitespace-nowrap">Pilih Template Ini</button>
                            </div>
                        </div>
                    </div>

                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
                        <div class="grid grid-cols-1 lg:grid-cols-3 gap-10">
                            <!-- Left: Presentation -->
                            <div class="lg:col-span-2 space-y-8">
                                <div class="bg-white p-3 rounded-3xl border border-slate-200 shadow-sm">
                                    <div class="w-full aspect-[16/10] bg-slate-100 rounded-2xl overflow-hidden relative border border-slate-200">
                                        <div class="absolute top-4 left-4 bg-slate-900/80 backdrop-blur text-white text-xs px-3 py-1.5 rounded-lg uppercase tracking-widest z-30 font-bold shadow-lg flex items-center"><i class="fa-solid fa-desktop mr-2"></i> Real Time Preview</div>
                                        <a href="${tpl.fileUrl}" target="_blank" class="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 opacity-0 hover:opacity-100 transition-opacity duration-300">
                                            <div class="bg-brand-600 text-white font-bold px-6 py-3 rounded-xl shadow-xl flex items-center transform hover:scale-105 transition-transform"><i class="fa-solid fa-external-link-alt mr-3"></i> Buka Full Preview di Tab Baru</div>
                                        </a>
                                        <div class="preview-skeleton" id="detail-skeleton-${tpl.id}"></div>
                                        <iframe 
                                            src="${tpl.fileUrl}" 
                                            class="full-preview-iframe"
                                            onload="document.getElementById('detail-skeleton-${tpl.id}').style.display='none';"
                                        ></iframe>
                                    </div>
                                    <div class="mt-4 flex justify-end">
                                        <a href="${tpl.fileUrl}" target="_blank" class="text-sm font-bold text-brand-600 hover:text-brand-800 flex items-center"><i class="fa-solid fa-expand mr-2"></i> Buka Layar Penuh</a>
                                    </div>
                                </div>
                                
                                <div class="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                                    <h3 class="text-2xl font-black text-slate-900 mb-6 border-b border-slate-100 pb-4">Struktur Halaman Web</h3>
                                    <p class="text-slate-600 mb-6">Template ini telah dirancang dengan struktur halaman standar untuk industrinya, namun tetap bisa ditambah atau dikurangi sesuai kebutuhan bisnis Anda.</p>
                                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        ${tpl.pagesIncluded.map(p => `
                                            <div class="flex items-center p-4 bg-slate-50 rounded-xl border border-slate-100">
                                                <div class="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-brand-500 mr-4 shadow-sm">
                                                    <i class="fa-regular fa-file-lines text-lg"></i>
                                                </div>
                                                <span class="font-bold text-slate-700">${p}</span>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            </div>

                            <!-- Right: Template Info -->
                            <div class="space-y-6">
                                <div class="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm lg:sticky lg:top-40">
                                    <div class="flex flex-wrap gap-2 mb-6">
                                        ${tpl.badges.map(b => components.badge(b)).join('')}
                                    </div>
                                    <h1 class="text-3xl font-black text-slate-900 mb-3 leading-tight">${tpl.name}</h1>
                                    <p class="text-slate-500 mb-8 text-base leading-relaxed">${tpl.description}</p>
                                    
                                    <div class="space-y-6 mb-8">
                                        <div>
                                            <div class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Kategori Industri</div>
                                            <div class="font-bold text-slate-800 bg-slate-100 border border-slate-200 inline-block px-4 py-1.5 rounded-lg text-sm">${tpl.category}</div>
                                        </div>
                                        <div>
                                            <div class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Sangat Direkomendasikan Untuk</div>
                                            <div class="flex flex-wrap gap-2">
                                                ${tpl.recommendedFor.map(r => `<span class="bg-brand-50 text-brand-700 px-3 py-1.5 rounded-lg text-xs font-bold border border-brand-100">${r}</span>`).join('')}
                                            </div>
                                        </div>
                                    </div>

                                    <div class="border-t border-slate-100 pt-6 mb-8">
                                        <h4 class="font-bold text-slate-900 mb-4 uppercase tracking-wider text-xs">Fitur Kunci Template</h4>
                                        <ul class="space-y-4">
                                            ${tpl.features.map(f => `
                                                <li class="flex items-center text-slate-700 font-medium text-sm">
                                                    <div class="w-6 h-6 rounded-full bg-green-100 text-green-600 flex items-center justify-center mr-3 flex-shrink-0">
                                                        <i class="fa-solid fa-check text-[10px]"></i>
                                                    </div>
                                                    ${f}
                                                </li>
                                            `).join('')}
                                        </ul>
                                    </div>

                                    <div class="bg-slate-50 p-4 rounded-xl border border-slate-100 mb-8">
                                        <div class="flex items-start">
                                            <i class="fa-solid fa-circle-info text-brand-500 mt-0.5 mr-3"></i>
                                            <p class="text-xs text-slate-600 leading-relaxed">Warna, teks, font, dan gambar pada template ini 100% bisa disesuaikan dengan identitas brand Anda saat proses kustomisasi.</p>
                                        </div>
                                    </div>

                                    <button onclick="navigate('order', {id: '${tpl.id}'})" class="w-full py-4 bg-brand-600 text-white rounded-xl font-bold text-lg hover:bg-brand-700 transition shadow-[0_10px_20px_rgba(37,99,235,0.3)]">Gunakan Desain Ini</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                `;
            },

            order: (id) => {
                const tpl = DB.templates.find(t => t.id === id) || DB.templates[0];
                WizardState.template = tpl;
                WizardState.currentStep = 1;
                setTimeout(() => {
                    renderWizardStep();
                    if (WizardState._autoCheckOnStep1 && WizardState.domain && WizardState.domain.name && typeof checkDomainAvailability === 'function') {
                        WizardState._autoCheckOnStep1 = false;
                        checkDomainAvailability();
                    }
                }, 50);

                return `
                <div class="bg-slate-50 min-h-screen py-12">
                    <div class="max-w-6xl mx-auto px-4">
                        <div class="text-center mb-10">
                            <h1 class="text-3xl font-black text-slate-900">Konfirmasi Pesanan</h1>
                            <p class="text-slate-500 mt-2">Lengkapi data untuk deployment website Anda.</p>
                        </div>

                        <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            <div class="lg:col-span-2 space-y-6" id="wizard-steps-container">
                                <!-- Wizard steps will be rendered here by order_engine.js -->
                            </div>

                            <div class="lg:col-span-1">
                                <div class="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden sticky top-24" id="sticky-summary-container">
                                    <!-- Sticky summary will be rendered here by order_engine.js -->
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                `;
            },
            pricing: () => {
                const tldRows = [
                    { ext: '.my.id', label: 'UMKM & Toko Lokal', y1: 'Rp 1.350.000', y2: 'Rp 2.250.000', renew: 'Rp 1.050.000 / thn' },
                    { ext: '.com', label: 'Global & Ekspor B2B', y1: 'Rp 1.450.000', y2: 'Rp 2.450.000', renew: 'Rp 1.150.000 / thn' },
                    { ext: '.id', label: 'Brand Nasional Resmi', y1: 'Rp 1.550.000', y2: 'Rp 2.650.000', renew: 'Rp 1.250.000 / thn' },
                    { ext: '.co.id', label: 'PT / CV Terdaftar', y1: 'Rp 1.600.000', y2: 'Rp 2.750.000', renew: 'Rp 1.300.000 / thn' }
                ];
                return `
                <div class="py-16 bg-slate-50 min-h-[80vh]">
                    <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="text-center max-w-3xl mx-auto mb-12">
                            <span class="inline-block px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-bold uppercase tracking-wider mb-3">Harga Transparan</span>
                            <h1 class="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">Satu Paket Lengkap Tanpa Biaya Tersembunyi</h1>
                            <p class="text-slate-600 mt-4 text-base sm:text-lg">Sudah termasuk registrasi domain resmi atas nama bisnis Anda, cloud hosting statis cepat, SSL otomatis, katalog produk, blog SEO, dan Visual Editor.</p>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
                            <div class="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm flex flex-col justify-between">
                                <div>
                                    <span class="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">Paket Mandiri (DIY)</span>
                                    <h2 class="text-2xl font-black text-slate-900 mt-4">Mulai Rp 1.350.000 <span class="text-sm font-semibold text-slate-500">/ tahun pertama</span></h2>
                                    <p class="text-sm text-slate-600 mt-2">Cocok untuk pemilik usaha yang ingin langsung tayang otomatis setelah pembayaran QRIS dan mengelola konten sendiri.</p>
                                    <ul class="mt-6 space-y-2.5 text-sm text-slate-700">
                                        <li><i class="fa-solid fa-check text-emerald-600 mr-2"></i> Aktivasi otomatis setelah pembayaran QRIS terverifikasi</li>
                                        <li><i class="fa-solid fa-check text-emerald-600 mr-2"></i> Visual Editor, CRUD Katalog Produk (hingga 200 item) &amp; Blog SEO</li>
                                        <li><i class="fa-solid fa-check text-emerald-600 mr-2"></i> Cek Ongkir UMKM, Form Leads B2B &amp; Preset DNS Email Bisnis</li>
                                        <li><i class="fa-solid fa-check text-emerald-600 mr-2"></i> Bebas biaya setup Rp 300.000 pada perpanjangan tahun ke-2</li>
                                    </ul>
                                </div>
                                <button onclick="navigate('templates')" class="mt-8 w-full py-3.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl transition">Pilih Template &amp; Mulai</button>
                            </div>

                            <div class="bg-slate-900 text-white rounded-3xl border border-slate-800 p-8 shadow-xl flex flex-col justify-between">
                                <div>
                                    <span class="text-xs font-bold uppercase tracking-wider text-amber-300 bg-amber-400/10 border border-amber-400/30 px-3 py-1 rounded-full">Paket Terima Beres (+Rp 400.000)</span>
                                    <h2 class="text-2xl font-black mt-4">Mulai Rp 1.750.000 <span class="text-sm font-semibold text-slate-400">/ tahun pertama</span></h2>
                                    <p class="text-sm text-slate-300 mt-2">Cocok untuk pengusaha sibuk. Tim kami menyiapkan teks profil, logo, katalog PDF, dan produk awal sebelum situs ditayangkan.</p>
                                    <ul class="mt-6 space-y-2.5 text-sm text-slate-200">
                                        <li><i class="fa-solid fa-check text-amber-400 mr-2"></i> Seluruh fasilitas Paket Mandiri (DIY)</li>
                                        <li><i class="fa-solid fa-check text-amber-400 mr-2"></i> Input hingga 15 produk awal, profil perusahaan &amp; kontak WhatsApp</li>
                                        <li><i class="fa-solid fa-check text-amber-400 mr-2"></i> Konfigurasi halaman dwibahasa (ID/EN) &amp; lampiran Company Profile PDF</li>
                                        <li><i class="fa-solid fa-check text-amber-400 mr-2"></i> Biaya jasa setup hanya dibayar 1 kali di tahun pertama</li>
                                    </ul>
                                </div>
                                <button onclick="if(typeof WizardState!=='undefined'){WizardState.serviceTier='managed_setup';} navigate('templates')" class="mt-8 w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-xl transition">Pesan Paket Terima Beres</button>
                            </div>
                        </div>

                        <div class="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                            <div class="px-6 py-5 border-b border-slate-100">
                                <h3 class="text-lg font-bold text-slate-900">Rincian Tarif Resmi Berdasarkan Ekstensi Domain (Paket Mandiri)</h3>
                            </div>
                            <div class="overflow-x-auto">
                                <table class="w-full text-left text-sm">
                                    <thead class="bg-slate-50 text-slate-600 text-xs uppercase">
                                        <tr>
                                            <th class="px-6 py-3.5 font-bold">Ekstensi</th>
                                            <th class="px-6 py-3.5 font-bold">Peruntukan</th>
                                            <th class="px-6 py-3.5 font-bold">Tahun ke-1</th>
                                            <th class="px-6 py-3.5 font-bold">Paket 2 Tahun</th>
                                            <th class="px-6 py-3.5 font-bold">Perpanjangan (Thn ke-2+)</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-100">
                                        ${tldRows.map(r => `
                                            <tr>
                                                <td class="px-6 py-4 font-black text-brand-700">${r.ext}</td>
                                                <td class="px-6 py-4 text-slate-600">${r.label}</td>
                                                <td class="px-6 py-4 font-bold text-slate-900">${r.y1}</td>
                                                <td class="px-6 py-4 font-bold text-slate-900">${r.y2}</td>
                                                <td class="px-6 py-4 text-emerald-700 font-semibold">${r.renew}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
                `;
            },
            faq: () => {
                const faqs = [
                    { q: "Apakah template bisa diubah warna dan gambarnya?", a: "Tentu saja. Anda memilih template sebagai fondasi tata letak (layout). Warna utama, jenis font, teks, gambar, dan logo akan kami sesuaikan sepenuhnya agar cocok dengan identitas brand bisnis Anda." },
                    { q: "Apakah cocok untuk eksportir?", a: "Sangat cocok. Kami memiliki kategori khusus template B2B Eksportir yang dilengkapi struktur konten standar internasional, seperti halaman fasilitas pabrik, info sertifikasi, kapasitas produksi, dan form inquiry spesifik untuk buyer global." },
                    { q: "Apakah bisa pakai domain sendiri?", a: "Bisa. Jika Anda sudah memiliki nama domain (seperti namabisnis.com), Anda cukup menginfokannya kepada tim kami. Kami akan memandu proses sinkronisasinya." },
                    { q: "Apakah harga sudah termasuk hosting?", a: "Ya. Semua paket harga HatiTiga sudah mencakup Cloud Hosting berkecepatan tinggi gratis untuk tahun pertama, memastikan website Anda selalu dapat diakses dengan cepat dari seluruh dunia." },
                    { q: "Berapa lama website selesai?", a: "Proses setup dan kustomisasi memakan waktu rata-rata 3 hingga 14 hari kerja, tergantung paket yang dipilih dan seberapa cepat Anda memberikan materi konten (foto/teks) kepada tim kami." },
                    { q: "Apakah bisa menampilkan katalog produk?", a: "Bisa. Tersedia halaman khusus Katalog Produk di mana Anda bisa menampilkan foto, spesifikasi detail, dan tombol langsung menuju WhatsApp atau form pemesanan." }
                ];

                return `
                <div class="py-20 bg-slate-50 min-h-[80vh]">
                    <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div class="text-center mb-16">
                            <h1 class="text-4xl font-black text-slate-900 mb-6">Pertanyaan Umum (FAQ)</h1>
                            <p class="text-lg text-slate-600 leading-relaxed">Jawaban untuk beberapa pertanyaan yang paling sering ditanyakan oleh klien HatiTiga.</p>
                        </div>

                        <div class="space-y-4">
                            ${faqs.map((f, i) => `
                                <div class="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden transition-all duration-300 hover:border-brand-300">
                                    <button class="w-full text-left px-6 py-5 font-bold text-slate-900 flex justify-between items-center focus:outline-none text-lg" onclick="document.getElementById('faq-${i}').classList.toggle('hidden'); this.querySelector('.fa-chevron-down').classList.toggle('rotate-180');">
                                        <span class="pr-6">${f.q}</span>
                                        <i class="fa-solid fa-chevron-down text-brand-500 transition-transform duration-300"></i>
                                    </button>
                                    <div id="faq-${i}" class="hidden px-6 pb-6 text-slate-600 leading-relaxed border-t border-slate-100 pt-4">
                                        ${f.a}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                        
                        <div class="mt-16 text-center bg-brand-50 p-8 rounded-3xl border border-brand-100">
                            <h4 class="font-bold text-slate-900 mb-2">Masih punya pertanyaan spesifik?</h4>
                            <p class="text-slate-600 mb-6 text-sm">Tim konsultan kami siap membantu Anda kapan saja.</p>
                            <button onclick="openWhatsApp('Halo HatiTiga, saya ada pertanyaan sebelum memesan website.')" class="px-6 py-3 bg-white border border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-50 transition shadow-sm"><i class="fa-brands fa-whatsapp text-green-500 mr-2 text-lg"></i> Chat kami di WhatsApp</button>
                        </div>
                    </div>
                </div>
                `;
            },

            login: () => `
                <div class="flex items-center justify-center min-h-[75vh] bg-slate-50 relative overflow-hidden fade-in py-12">
                    <!-- Elemen Dekoratif -->
                    <div class="absolute w-96 h-96 bg-brand-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 -top-10 -left-10"></div>
                    <div class="absolute w-96 h-96 bg-purple-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 bottom-10 right-10"></div>

                    <div class="relative z-10 w-full max-w-md p-8 mx-4 bg-white/70 backdrop-blur-xl border border-white rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                        <div class="text-center mb-8">
                            <div class="w-16 h-16 bg-brand-100 text-brand-600 rounded-2xl flex items-center justify-center mx-auto mb-4 transform -rotate-6 shadow-sm">
                                <i class="fa-solid fa-lock text-2xl"></i>
                            </div>
                            <h2 class="text-2xl font-extrabold text-slate-900 tracking-tight">Selamat Datang</h2>
                            <p class="text-slate-500 mt-2 text-sm font-medium">Silakan login ke akun Anda</p>
                        </div>

                        <form id="login-form" class="space-y-5" onsubmit="handleLogin(event)">
                            <div id="login-error" class="hidden bg-red-50 text-red-600 text-sm p-3 rounded-xl border border-red-100 text-center font-medium"></div>
                            
                            <div>
                                <label class="block text-sm font-bold text-slate-700 mb-1.5 ml-1">Username</label>
                                <input type="text" id="username" required class="w-full px-4 py-3.5 bg-white/50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-all placeholder:text-slate-400" placeholder="Masukkan username">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-bold text-slate-700 mb-1.5 ml-1">Password</label>
                                <input type="password" id="password" required class="w-full px-4 py-3.5 bg-white/50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-all placeholder:text-slate-400" placeholder="Masukkan password">
                            </div>
                            
                            <button type="submit" class="w-full py-4 mt-4 bg-brand-600 text-white rounded-2xl font-bold hover:bg-brand-700 transition-all shadow-lg shadow-brand-500/30 active:scale-[0.98]">
                                Masuk ke Akun
                            </button>
                        </form>
                        
                        <div class="mt-6 text-center border-t border-slate-100 pt-4">
                            <p class="text-xs text-slate-500">Belum punya akses? Akun dibuat otomatis setelah pemesanan website selesai.</p>
                        </div>
                    </div>
                </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `,
            tutorial: () => `
                <div class="bg-slate-50 min-h-screen py-16">
                    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <!-- Top Tutorial Heading Section -->
                        <div class="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-16 gap-8">
                            <div class="max-w-3xl font-sans">
                                <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-50 border border-brand-100 text-brand-600 font-bold text-xs uppercase tracking-wider mb-6">
                                    <span class="w-4 h-4 rounded-full bg-brand-600 text-white flex items-center justify-center text-[10px]"><i class="fa-solid fa-play"></i></span>
                                    <span>Panduan &middot; Tutorial</span>
                                </div>
                                <h1 class="text-3xl sm:text-5xl font-black text-slate-900 leading-tight">
                                    Dua cara <span class="relative inline-block z-10 px-1"><i>mudah</i><span class="absolute left-0 bottom-1.5 w-full h-3 bg-brand-200/60 -z-10 rounded"></span></span> menggunakan Webdagang.id.
                                </h1>
                                <p class="text-base sm:text-lg text-slate-600 mt-6 leading-relaxed">
                                    Pilih jalur yang paling sesuai. Mulai dari pencarian domain kalau kamu sudah punya nama brand, atau telusuri koleksi template dulu kalau ingin lihat tampilan sebelum memutuskan.
                                </p>
                            </div>
                            <div class="lg:text-right max-w-xs border-l-2 border-brand-500/30 pl-6 py-2">
                                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Estimasi Waktu</span>
                                <p class="text-xs text-slate-500 font-medium leading-relaxed italic">
                                    Website kamu siap dalam waktu maksimal <span class="font-bold text-slate-800">2x24 jam</span> setelah pembayaran.
                                </p>
                            </div>
                        </div>

                        <!-- Stepper Section 01: Cara Pertama -->
                        <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mb-20">
                            <!-- Left Info -->
                            <div class="lg:col-span-4">
                                <div class="text-6xl font-black text-brand-600 mb-2">01</div>
                                <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-3">Cara Pertama</span>
                                <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mb-4">Mulai dari domain.</h2>
                                <p class="text-sm text-slate-600 leading-relaxed">
                                    Cari nama domain yang kamu inginkan dulu, baru pilih template, isi data, dan selesaikan pembayaran. Cocok kalau kamu sudah punya nama brand atau website yang mau dipesan.
                                </p>
                            </div>
                            
                            <!-- Right Stepper Visual Card (Accordion style) -->
                            <div class="lg:col-span-8">
                                <div class="border border-slate-200 rounded-3xl bg-white shadow-lg overflow-hidden">
                                    <button onclick="document.getElementById('tutorial-step1-content').classList.toggle('hidden'); document.getElementById('tutorial-step1-chevron').classList.toggle('rotate-180');" class="w-full flex justify-between items-center px-8 py-6 bg-white font-bold text-slate-800 text-lg border-b border-slate-100 focus:outline-none">
                                        <span>Cari domain dulu</span>
                                        <i id="tutorial-step1-chevron" class="fa-solid fa-chevron-up text-brand-600 transition-transform duration-200"></i>
                                    </button>
                                    <div id="tutorial-step1-content" class="p-8">
                                        <!-- Step visual content -->
                                        <div class="relative py-4">
                                            <!-- horizontal connection path on desktop -->
                                            <div class="hidden lg:block absolute top-[52px] left-[10%] right-[10%] h-1 bg-slate-100 rounded-full z-0"></div>
                                            
                                            <!-- Top row steps (1 to 4) -->
                                            <div class="grid grid-cols-2 md:grid-cols-4 gap-6 text-center relative z-10">
                                                <!-- Step 1 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">1</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="flex items-center border border-slate-200 rounded-lg p-1 bg-white max-w-[120px]">
                                                            <div class="w-12 h-3 bg-slate-100 rounded"></div>
                                                            <div class="w-5 h-5 rounded bg-brand-600 flex items-center justify-center text-white text-[9px] ml-2"><i class="fa-solid fa-magnifying-glass"></i></div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Cari domain kamu</span>
                                                </div>
                                                <!-- Step 2 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">2</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="flex items-center gap-2">
                                                            <i class="fa-solid fa-globe text-2xl text-brand-500"></i>
                                                            <div class="text-left leading-none">
                                                                <div class="text-[9px] font-bold text-slate-800">✓ .COM</div>
                                                                <div class="text-[9px] font-semibold text-slate-400">.ID</div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Pilih ekstensi yang cocok</span>
                                                </div>
                                                <!-- Step 3 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">3</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-12 h-9 border border-slate-200 rounded bg-white p-1 flex flex-col gap-0.5 shadow-sm">
                                                            <div class="flex gap-0.5"><span class="w-0.5 h-0.5 rounded-full bg-slate-300"></span><span class="w-0.5 h-0.5 rounded-full bg-slate-300"></span></div>
                                                            <div class="grid grid-cols-2 gap-0.5 flex-grow">
                                                                <div class="bg-brand-100 rounded-sm"></div>
                                                                <div class="bg-brand-50 rounded-sm"></div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Pilih Template Website</span>
                                                </div>
                                                <!-- Step 4 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">4</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-8 h-10 border border-slate-200 rounded bg-white p-1 flex flex-col gap-1 shadow-sm text-left justify-center">
                                                            <div class="flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-brand-500 flex items-center justify-center text-[4px] text-white">✓</span><span class="h-0.5 w-3 bg-slate-200 rounded"></span></div>
                                                            <div class="flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-brand-500 flex items-center justify-center text-[4px] text-white">✓</span><span class="h-0.5 w-4 bg-slate-200 rounded"></span></div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Lengkapi Data</span>
                                                </div>
                                            </div>

                                            <div class="my-8 flex justify-center">
                                                <div class="w-1 h-8 bg-slate-100 rounded"></div>
                                            </div>

                                            <div class="hidden lg:block absolute bottom-[52px] left-[20%] right-[20%] h-1 bg-slate-100 rounded-full z-0"></div>

                                            <!-- Bottom row steps (5 to 7) -->
                                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center relative z-10 max-w-3xl mx-auto">
                                                <!-- Step 5 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">5</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-10 h-8 border border-slate-200 rounded bg-white p-1 flex flex-col gap-0.5 shadow-sm justify-center">
                                                            <div class="flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-sm bg-brand-500 flex items-center justify-center text-[4px] text-white">✓</span><span class="h-0.5 w-5 bg-slate-200 rounded"></span></div>
                                                            <div class="flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-sm bg-slate-100"></span><span class="h-0.5 w-4 bg-slate-200 rounded"></span></div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Pilih Paket Pembayaran</span>
                                                </div>
                                                <!-- Step 6 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">6</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-12 h-8 bg-brand-600 rounded p-1 text-white flex flex-col justify-between shadow-sm">
                                                            <span class="w-2.5 h-1 bg-yellow-400 rounded-sm"></span>
                                                            <span class="text-[5px] tracking-widest text-slate-200">•••• ••••</span>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Selesaikan Pembayaran</span>
                                                </div>
                                                <!-- Step 7 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">7</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-9 h-9 rounded-full bg-brand-50 border border-brand-200 text-brand-600 flex items-center justify-center relative shadow-sm">
                                                            <i class="fa-solid fa-certificate text-xl text-yellow-500 animate-pulse"></i>
                                                            <i class="fa-solid fa-check text-[10px] text-brand-600 absolute"></i>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Silakan tunggu 2x24 jam.<br>Website Anda siap digunakan</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Stepper Section 02: Cara Kedua -->
                        <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mb-20">
                            <!-- Left Stepper Visual Card (Accordion style) -->
                            <div class="lg:col-span-8 order-2 lg:order-1">
                                <div class="border border-slate-200 rounded-3xl bg-white shadow-lg overflow-hidden">
                                    <button onclick="document.getElementById('tutorial-step2-content').classList.toggle('hidden'); document.getElementById('tutorial-step2-chevron').classList.toggle('rotate-180');" class="w-full flex justify-between items-center px-8 py-6 bg-white font-bold text-slate-800 text-lg border-b border-slate-100 focus:outline-none">
                                        <span>Cari template dulu</span>
                                        <i id="tutorial-step2-chevron" class="fa-solid fa-chevron-up text-brand-600 transition-transform duration-200"></i>
                                    </button>
                                    <div id="tutorial-step2-content" class="p-8">
                                        <!-- Step visual content (Order: 1, 3, 2, 4) -->
                                        <div class="relative py-4">
                                            <!-- horizontal connection path on desktop -->
                                            <div class="hidden lg:block absolute top-[52px] left-[10%] right-[10%] h-1 bg-slate-100 rounded-full z-0"></div>
                                            
                                            <!-- Top row steps (1, 3, 2, 4) -->
                                            <div class="grid grid-cols-2 md:grid-cols-4 gap-6 text-center relative z-10">
                                                <!-- Step 1 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">1</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="flex items-center border border-slate-200 rounded-lg p-1 bg-white max-w-[120px]">
                                                            <div class="w-12 h-3 bg-slate-100 rounded"></div>
                                                            <div class="w-5 h-5 rounded bg-brand-600 flex items-center justify-center text-white text-[9px] ml-2"><i class="fa-solid fa-magnifying-glass"></i></div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Cari domain kamu</span>
                                                </div>
                                                <!-- Step 3 (Swapped to be step 2 in visual order) -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">3</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-12 h-9 border border-slate-200 rounded bg-white p-1 flex flex-col gap-0.5 shadow-sm">
                                                            <div class="flex gap-0.5"><span class="w-0.5 h-0.5 rounded-full bg-slate-300"></span><span class="w-0.5 h-0.5 rounded-full bg-slate-300"></span></div>
                                                            <div class="grid grid-cols-2 gap-0.5 flex-grow">
                                                                <div class="bg-brand-100 rounded-sm"></div>
                                                                <div class="bg-brand-50 rounded-sm"></div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Pilih Template Website</span>
                                                </div>
                                                <!-- Step 2 (Swapped to be step 3 in visual order) -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">2</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="flex items-center gap-2">
                                                            <i class="fa-solid fa-globe text-2xl text-brand-500"></i>
                                                            <div class="text-left leading-none">
                                                                <div class="text-[9px] font-bold text-slate-800">✓ .COM</div>
                                                                <div class="text-[9px] font-semibold text-slate-400">.ID</div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Pilih ekstensi yang cocok</span>
                                                </div>
                                                <!-- Step 4 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">4</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-8 h-10 border border-slate-200 rounded bg-white p-1 flex flex-col gap-1 shadow-sm text-left justify-center">
                                                            <div class="flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-brand-500 flex items-center justify-center text-[4px] text-white">✓</span><span class="h-0.5 w-3 bg-slate-200 rounded"></span></div>
                                                            <div class="flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-brand-500 flex items-center justify-center text-[4px] text-white">✓</span><span class="h-0.5 w-4 bg-slate-200 rounded"></span></div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Lengkapi Data</span>
                                                </div>
                                            </div>

                                            <div class="my-8 flex justify-center">
                                                <div class="w-1 h-8 bg-slate-100 rounded"></div>
                                            </div>

                                            <div class="hidden lg:block absolute bottom-[52px] left-[20%] right-[20%] h-1 bg-slate-100 rounded-full z-0"></div>

                                            <!-- Bottom row steps (5 to 7) -->
                                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center relative z-10 max-w-3xl mx-auto">
                                                <!-- Step 5 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">5</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-10 h-8 border border-slate-200 rounded bg-white p-1 flex flex-col gap-0.5 shadow-sm justify-center">
                                                            <div class="flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-sm bg-brand-500 flex items-center justify-center text-[4px] text-white">✓</span><span class="h-0.5 w-5 bg-slate-200 rounded"></span></div>
                                                            <div class="flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-sm bg-slate-100"></span><span class="h-0.5 w-4 bg-slate-200 rounded"></span></div>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Pilih Paket Pembayaran</span>
                                                </div>
                                                <!-- Step 6 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">6</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-12 h-8 bg-brand-600 rounded p-1 text-white flex flex-col justify-between shadow-sm">
                                                            <span class="w-2.5 h-1 bg-yellow-400 rounded-sm"></span>
                                                            <span class="text-[5px] tracking-widest text-slate-200">•••• ••••</span>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Selesaikan Pembayaran</span>
                                                </div>
                                                <!-- Step 7 -->
                                                <div class="flex flex-col items-center">
                                                    <div class="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-sm mb-3">7</div>
                                                    <div class="bg-white border border-slate-100 rounded-xl p-3 shadow-sm inline-block mb-3 min-h-[64px] flex items-center justify-center">
                                                        <div class="w-9 h-9 rounded-full bg-brand-50 border border-brand-200 text-brand-600 flex items-center justify-center relative shadow-sm">
                                                            <i class="fa-solid fa-certificate text-xl text-yellow-500 animate-pulse"></i>
                                                            <i class="fa-solid fa-check text-[10px] text-brand-600 absolute"></i>
                                                        </div>
                                                    </div>
                                                    <span class="text-xs font-semibold text-slate-700">Silakan tunggu 2x24 jam.<br>Website Anda siap digunakan</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Right Info -->
                            <div class="lg:col-span-4 order-1 lg:order-2">
                                <div class="text-6xl font-black text-brand-600 mb-2">02</div>
                                <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-3">Cara Kedua</span>
                                <h2 class="text-2xl sm:text-3xl font-black text-slate-900 mb-4">Mulai dari template.</h2>
                                <p class="text-sm text-slate-600 leading-relaxed">
                                    Telusuri koleksi desain template terlebih dahulu, pilih yang paling sesuai dengan bisnismu, lalu lanjutkan dengan domain, data, dan pembayaran. Cocok kalau kamu ingin lihat tampilan dulu sebelum memutuskan.
                                </p>
                            </div>
                        </div>

                        <!-- CTA Section Banner -->
                        <div class="bg-[#1e3a8a] text-white rounded-[2rem] p-8 md:p-16 relative overflow-hidden shadow-xl mb-8 font-sans">
                            <div class="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                            <!-- Background glow decorators -->
                            <div class="absolute w-72 h-72 bg-brand-500/20 rounded-full filter blur-3xl -top-10 -right-10"></div>
                            <div class="absolute w-72 h-72 bg-brand-500/10 rounded-full filter blur-3xl bottom-0 left-10"></div>
                            
                            <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                                <div class="lg:col-span-7">
                                    <span class="text-xs font-bold text-brand-300 uppercase tracking-widest block mb-3">Siap Mulai</span>
                                    <h2 class="text-3xl sm:text-5xl font-black leading-tight">
                                        Pilih jalur dan <span class="relative inline-block z-10 px-1"><i>bikin website</i><span class="absolute left-0 bottom-1.5 w-full h-3 bg-brand-500/40 -z-10 rounded"></span></span> kamu sekarang.
                                    </h2>
                                </div>
                                <div class="lg:col-span-5 flex flex-col gap-4">
                                    <button onclick="navigate('templates')" class="w-full py-4 bg-brand-600 text-white rounded-2xl font-bold hover:bg-brand-700 transition shadow-lg flex items-center justify-center gap-2">
                                        <i class="fa-solid fa-globe text-sm"></i> Mulai dari domain &rarr;
                                    </button>
                                    <button onclick="navigate('templates')" class="w-full py-4 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-2xl font-bold transition flex items-center justify-center gap-2">
                                        <i class="fa-solid fa-palette text-sm"></i> Mulai dari template
                                    </button>
                                    <button onclick="openWhatsApp('Halo HatiTiga, saya mau konsultasi cara bikin website.')" class="w-full py-4 bg-transparent hover:bg-white/5 text-slate-300 rounded-2xl font-bold transition flex items-center justify-center gap-2 text-sm">
                                        <i class="fa-brands fa-whatsapp text-green-500 text-lg"></i> Konsultasi dulu via WhatsApp
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Bottom banner -->
                        <div class="bg-brand-600 text-white p-6 md:p-8 rounded-3xl flex flex-col md:flex-row justify-between items-center gap-6 shadow-md font-sans">
                            <div>
                                <h3 class="text-xl sm:text-2xl font-extrabold mb-1">Siap Bikin Website Tanpa Ribet?</h3>
                                <p class="text-slate-100 text-sm font-medium">Mulai dari Rp 1 jutaan/tahun, lengkap dengan domain dan hosting.</p>
                            </div>
                            <button onclick="navigate('templates')" class="px-8 py-4 bg-white text-brand-600 font-bold rounded-2xl hover:bg-slate-50 transition shadow-md whitespace-nowrap">
                                Buat Website Sekarang
                            </button>
                        </div>
                    </div>
                </div>
            `,

            service: (id) => {
                if (id === 'umkm') return pages.serviceUMKM();
                const seg = SERVICE_DATA[id] || SERVICE_DATA.ekspor;
                const relatedTemplates = DB.templates.filter(t =>
                    t.status === 'published' && (seg.categoryFilter === 'Semua' || t.category === seg.categoryFilter)
                ).slice(0, 4);

                return `
                    <!-- 1. Breadcrumb Bar -->
                    <div class="bg-slate-50 border-b border-slate-200/70 pt-20 sm:pt-24 pb-4 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-xs font-semibold text-slate-500 flex items-center gap-2">
                            <span class="hover:text-brand-600 cursor-pointer transition" onclick="navigate('home')">Beranda</span>
                            <i class="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
                            <span class="text-slate-700">Layanan</span>
                            <i class="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
                            <span class="text-brand-600 font-bold">${seg.title}</span>
                        </div>
                    </div>

                    <!-- 2. Hero Section (Headline & Subheadline) -->
                    <section class="relative py-12 sm:py-24 overflow-hidden bg-white border-b border-slate-100 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                            <div class="max-w-4xl">
                                <!-- Segment Badge -->
                                <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black tracking-wider uppercase border border-brand-200 bg-brand-50 text-brand-700 shadow-2xs mb-6">
                                    <i class="fa-solid ${seg.icon} text-brand-600 text-sm"></i>
                                    <span>Layanan Spesialis &middot; ${seg.title}</span>
                                </div>
                                
                                <!-- Headline -->
                                <h1 class="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-950 tracking-tight leading-[1.15] sm:leading-[1.15] mb-6">
                                    ${seg.headline}
                                </h1>
                                
                                <!-- Subheadline -->
                                <p class="text-base sm:text-2xl text-slate-600 font-medium leading-relaxed mb-8 sm:mb-10 max-w-3xl">
                                    ${seg.subheadline}
                                </p>
                                
                                <!-- Action CTA Button -->
                                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 sm:gap-4">
                                    <button onclick="openWhatsApp('${seg.waMessage}')" class="px-8 py-4 bg-brand-600 hover:bg-brand-700 text-white font-black text-base sm:text-lg rounded-2xl active:scale-95 transition-all shadow-xl flex items-center justify-center gap-3 group">
                                        <i class="fa-brands fa-whatsapp text-2xl text-white"></i>
                                        <span>${seg.ctaText} &rarr;</span>
                                    </button>
                                    <button onclick="document.getElementById('service-detail-section').scrollIntoView({ behavior: 'smooth' })" class="px-6 py-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm sm:text-base rounded-2xl transition-colors flex items-center justify-center gap-2">
                                        <span>Pelajari Alasan &amp; Solusinya</span>
                                        <i class="fa-solid fa-arrow-down text-brand-600 text-xs"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 3. Masalah vs Solusi Section -->
                    <section id="service-detail-section" class="py-16 sm:py-24 bg-slate-50 border-b border-slate-200/80 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
                                <h2 class="text-xs sm:text-sm font-black tracking-widest uppercase text-brand-600 mb-2">Mengapa Membangun Sekarang?</h2>
                                <h3 class="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">Dari Masalah di Lapangan Menuju <span class="bg-brand-600 text-white px-2.5 py-0.5 rounded italic font-bold -skew-x-2 inline-block">Solusi Tanpa Ribet</span></h3>
                            </div>
                            
                            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                                <!-- Left: MASALAH -->
                                <div class="lg:col-span-6 bg-white p-6 sm:p-8 lg:p-10 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden hover:border-red-300 transition-all">
                                    <div>
                                        <div class="w-14 h-14 bg-red-50 border border-red-100 text-red-500 rounded-2xl flex items-center justify-center text-2xl mb-6">
                                            <i class="fa-solid fa-triangle-exclamation"></i>
                                        </div>
                                        <div class="text-xs font-bold text-red-600 uppercase tracking-widest mb-1">Identifikasi Masalah</div>
                                        <h4 class="text-2xl font-black text-slate-900 mb-4 leading-snug">Hambatan &amp; Keraguan yang Kerap Terjadi</h4>
                                        <p class="text-slate-600 text-base sm:text-lg leading-relaxed font-normal">${seg.problemText}</p>
                                    </div>
                                    <div class="mt-8 pt-4 border-t border-slate-100 flex items-center gap-2.5 text-xs font-bold text-red-600">
                                        <i class="fa-solid fa-circle-xmark text-sm"></i>
                                        <span>Berpotensi menghambat pertumbuhan transaksi &amp; kepercayaan calon klien</span>
                                    </div>
                                </div>

                                <!-- Right: SOLUSI -->
                                <div class="lg:col-span-6 bg-white p-6 sm:p-8 lg:p-10 rounded-3xl border border-brand-200 shadow-sm flex flex-col justify-between relative overflow-hidden hover:border-brand-400 transition-all">
                                    <div>
                                        <div class="w-14 h-14 bg-brand-50 border border-brand-200 text-brand-600 rounded-2xl flex items-center justify-center text-2xl mb-6">
                                            <i class="fa-solid fa-check-double"></i>
                                        </div>
                                        <div class="text-xs font-bold text-brand-600 uppercase tracking-widest mb-1">Solusi Nyata HatiTiga</div>
                                        <h4 class="text-2xl font-black text-slate-900 mb-4 leading-snug">${seg.solutionIntro}</h4>
                                        <ul class="space-y-4">
                                            ${seg.solutionPoints.map(pt => `
                                                <li class="flex items-start gap-3">
                                                    <div class="w-6 h-6 rounded-full bg-brand-50 text-brand-600 font-extrabold flex items-center justify-center text-xs flex-shrink-0 mt-0.5 border border-brand-200">
                                                        <i class="fa-solid fa-check"></i>
                                                    </div>
                                                    <span class="text-slate-700 text-base font-semibold leading-relaxed">${pt}</span>
                                                </li>
                                            `).join('')}
                                        </ul>
                                    </div>
                                    <div class="mt-8 pt-4 border-t border-slate-100 flex items-center gap-2.5 text-xs font-bold text-brand-600">
                                        <i class="fa-solid fa-shield-halved text-sm"></i>
                                        <span>Website langsung online terstruktur berstandar profesional teruji</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 4. Value Angle (Kenapa HatiTiga) -->
                    <section class="py-16 sm:py-20 bg-slate-900 text-white relative overflow-hidden font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                            <div class="max-w-4xl mx-auto bg-slate-800/80 border border-slate-700/80 rounded-3xl p-8 sm:p-12 lg:p-14 shadow-xl relative overflow-hidden">
                                <div class="absolute -right-10 -bottom-10 opacity-5 text-[180px] pointer-events-none text-brand-400">
                                    <i class="fa-solid ${seg.icon}"></i>
                                </div>
                                <div class="inline-flex items-center gap-2 px-3 py-1 bg-brand-500/10 border border-brand-500/30 text-brand-400 rounded-lg text-xs font-black uppercase tracking-wider mb-6">
                                    <i class="fa-solid fa-gem"></i> Value Angle HatiTiga
                                </div>
                                <h3 class="text-2xl sm:text-4xl font-black text-white mb-6 leading-tight">
                                    Mengapa Bersama <span class="text-brand-400">HatiTiga?</span>
                                </h3>
                                <p class="text-slate-200 text-base sm:text-2xl leading-relaxed font-normal mb-8">
                                    "${seg.valueAngle}"
                                </p>
                                <div class="flex flex-wrap items-center gap-4 pt-6 border-t border-slate-700 text-slate-300 text-xs sm:text-sm font-semibold">
                                    <span class="flex items-center gap-2"><i class="fa-solid fa-lock text-brand-400"></i> Kendali Penuh Brand &amp; Data</span>
                                    <span class="text-slate-500">&bull;</span>
                                    <span class="flex items-center gap-2"><i class="fa-solid fa-bolt text-brand-400"></i> MVP-First Principle</span>
                                    <span class="text-slate-500">&bull;</span>
                                    <span class="flex items-center gap-2"><i class="fa-solid fa-handshake text-brand-400"></i> Tanpa Komisi Pihak Ke-3</span>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 5. Related Templates Showcase -->
                    <section class="py-16 sm:py-24 bg-white border-b border-slate-100 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
                                <div>
                                    <div class="flex items-center gap-3 mb-3">
                                        <div class="w-8 h-[2px] bg-brand-600"></div>
                                        <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] uppercase">Rekomendasi Desain Siap Pakai</span>
                                    </div>
                                    <h3 class="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">
                                        Koleksi Desain untuk <span class="bg-brand-600 text-white px-2 py-0.5 rounded italic font-bold -skew-x-2 inline-block">${seg.title}</span>
                                    </h3>
                                    <p class="text-slate-500 text-sm sm:text-base mt-2">Pilih dari katalog visual kami atau hubungi kami untuk mendiskusikan kustomisasinya.</p>
                                </div>
                                ${seg.categoryFilter !== 'Semua' ? `
                                    <button onclick="appState.filter.category='${seg.categoryFilter}'; navigate('templates');" class="px-6 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl transition text-sm flex items-center gap-2 whitespace-nowrap self-start md:self-auto shadow-xs">
                                        <span>Lihat Semua Template ${seg.title}</span>
                                        <i class="fa-solid fa-arrow-right"></i>
                                    </button>
                                ` : `
                                    <button onclick="navigate('templates');" class="px-6 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl transition text-sm flex items-center gap-2 whitespace-nowrap self-start md:self-auto shadow-xs">
                                        <span>Jelajahi Seluruh Koleksi Template</span>
                                        <i class="fa-solid fa-arrow-right"></i>
                                    </button>
                                `}
                            </div>

                            ${relatedTemplates.length > 0 ? `
                                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
                                    ${relatedTemplates.map(tpl => components.templateCard(tpl)).join('')}
                                </div>
                            ` : `
                                <div class="bg-slate-50 border border-slate-200 rounded-3xl p-12 text-center max-w-2xl mx-auto">
                                    <i class="fa-solid fa-wand-magic-sparkles text-5xl text-brand-600 mb-4 animate-pulse"></i>
                                    <h4 class="text-xl font-black text-slate-900 mb-2">Desain Kustom Khusus untuk Anda</h4>
                                    <p class="text-slate-600 text-sm mb-6">Kami siap merancang website dan sistem digital eksklusif sesuai alur kerja riil bisnis Anda.</p>
                                    <button onclick="openWhatsApp('${seg.waMessage}')" class="px-8 py-3.5 bg-brand-600 text-white font-black rounded-xl hover:bg-brand-700 transition shadow-lg inline-flex items-center gap-2">
                                        <i class="fa-brands fa-whatsapp text-xl"></i> Konsultasi Pesanan Khusus
                                    </button>
                                </div>
                            `}
                        </div>
                    </section>

                    <!-- 6. Dedicated Bottom Segment CTA Banner -->
                    <section class="py-16 sm:py-24 bg-slate-900 text-white text-center relative overflow-hidden font-sans">
                        <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                            <h2 class="text-3xl sm:text-5xl font-black mb-4 leading-tight">Siap Membangun Kehadiran Digital yang Meyakinkan?</h2>
                            <p class="text-slate-300 text-base sm:text-xl mb-10 max-w-2xl mx-auto">Mari berdiskusi langsung dengan tim konsultan kami. Tidak ada biaya konsultasi, pengerjaan cepat, dan fokus pada hasil riil.</p>
                            
                            <button onclick="openWhatsApp('${seg.waMessage}')" class="px-10 py-5 bg-brand-600 hover:bg-brand-500 text-white font-black text-lg sm:text-xl rounded-2xl transition-all duration-300 shadow-xl hover:scale-105 active:scale-95 inline-flex items-center justify-center gap-3 group">
                                <i class="fa-brands fa-whatsapp text-2xl text-white"></i>
                                <span>${seg.ctaText} &rarr;</span>
                            </button>
                        </div>
                    </section>
                `;
            },

            serviceUMKM: () => {
                const umkmTemplates = DB.templates.filter(t => t.status === 'published' && t.category === 'Company Profile').slice(0, 4);

                const faqs = [
                    { q: "1. Usaha saya masih kecil, apa perlu website?", a: "Justru di usaha kecil ini paling kerasa manfaatnya — orang baru butuh alasan kuat buat percaya sebelum mereka berani transfer uang atau pesan dalam kuantitas banyak ke usaha yang belum mereka kenal seutuhnya." },
                    { q: "2. Saya sudah aktif di Instagram / TikTok, kenapa masih butuh website?", a: "Media sosial sangat bagus buat dilihat orang sehari-hari, tapi tidak bisa dipakai sebagai 'bukti resmi' atau katalog menetap jika ada pihak yang minta dokumen usaha, misalnya untuk proposal permodalan, program bantuan daerah, atau kerja sama dengan instansi besar." },
                    { q: "3. Saya bisa update sendiri produknya, tidak?", a: "Sangat bisa! Kami menyediakan panel admin yang dirancang ekstra mudah dipahami (seperti Anda mengisi status atau upload foto di media sosial). Kalaupun ada yang membingungkan, Anda bisa langsung hubungi tim HatiTiga via WA untuk berkonsultasi kapan pun." },
                    { q: "4. Kalau saya belum punya NIB (Nomor Induk Berusaha), bagaimana?", a: "Tidak masalah sama sekali! Anda tetap bisa langsung meluncurkan website company profile dan katalog produk dulu. Nanti sewaktu-waktu setelah NIB atau sertifikasi Anda sudah terbit, tim kami siap bantu melampirkannya ke website Anda tanpa biaya tambahan." },
                    { q: "5. Berapa lama sampai website saya jadi?", a: "Untuk paket company profile & katalog UMKM standar, proses pengerjaan rata-rata selesai hanya dalam 2 hingga 3 hari kerja setelah Anda mengirimkan foto produk, deskripsi singkat, serta info usaha kepada kami." },
                    { q: "6. Nanti bisa upgrade ke toko online yang ada keranjang belanja?", a: "Tentu bisa! Arsitektur website HatiTiga memang dibuat agar mudah dikembangkan (scalable) sehingga Anda tidak perlu pindah-pindah layanan atau bayar dari awal lagi jika di masa depan ingin memasang sistem keranjang belanja atau pembayaran otomatis." },
                    { q: "7. Apakah HatiTiga mengenakan potongan komisi dari penjualan saya?", a: "Tidak ada potongan sepeser pun! Website ini adalah 100% hak milik Anda. Seluruh pemesanan dan percakapan masuk langsung ke nomor WhatsApp Anda tanpa perantara pihak ketiga." }
                ];

                return `
                    <!-- 1. Breadcrumb Bar -->
                    <div class="bg-slate-50 border-b border-slate-200/70 pt-20 sm:pt-24 pb-4 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-xs font-semibold text-slate-500 flex items-center gap-2">
                            <span class="hover:text-brand-600 cursor-pointer transition" onclick="navigate('home')">Beranda</span>
                            <i class="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
                            <span class="text-slate-700">Layanan</span>
                            <i class="fa-solid fa-chevron-right text-[10px] text-slate-400"></i>
                            <span class="text-brand-600 font-bold">UMKM &amp; Usaha Berkembang</span>
                        </div>
                    </div>

                    <!-- 2. Bagian Pembuka (Hero Section) -->
                    <section class="relative py-12 sm:py-24 overflow-hidden bg-white border-b border-slate-100 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                            <div class="max-w-4xl">
                                <!-- Segment Badge -->
                                <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black tracking-wider uppercase border border-brand-200 bg-brand-50 text-brand-700 shadow-2xs mb-6">
                                    <i class="fa-solid fa-store text-brand-600 text-sm"></i>
                                    <span>Solusi Website Sederhana Untuk UMKM Indonesia</span>
                                </div>
                                
                                <!-- Judul (Headline) -->
                                <h1 class="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-950 tracking-tight leading-[1.15] sm:leading-[1.15] mb-6">
                                    Sebelum Percaya dan Transfer, <span class="text-brand-600">Orang Cek Usaha Anda Dulu di Google.</span>
                                </h1>
                                
                                <!-- Kalimat penjelas -->
                                <p class="text-base sm:text-2xl text-slate-600 font-medium leading-relaxed mb-8 max-w-3xl">
                                    Kami bantu ngebikin website sederhana buat usaha Anda — ada nama usaha, daftar produk, dan tombol pesan langsung ke WhatsApp. Tujuannya satu: biar orang yang belum kenal usaha Anda jadi lebih percaya dan gampang menemukan Anda.
                                </p>
                                
                                <!-- Tombol aksi utama & kedua -->
                                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 sm:gap-4 mb-8">
                                    <button onclick="openWhatsApp('Halo Tim HatiTiga, saya mau tanya-tanya dulu (gratis) soal pembuatan website sederhana untuk usaha UMKM saya.')" class="px-8 py-4 bg-brand-600 text-white font-black text-base sm:text-lg rounded-2xl hover:bg-brand-700 active:scale-95 transition-all shadow-xl flex items-center justify-center gap-3 group">
                                        <i class="fa-brands fa-whatsapp text-2xl text-white"></i>
                                        <span>Tanya-Tanya Dulu (Gratis, lewat WhatsApp) &rarr;</span>
                                    </button>
                                    <button onclick="navigate('templates')" class="px-6 py-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm sm:text-base rounded-2xl transition-colors flex items-center justify-center gap-2">
                                        <i class="fa-solid fa-magnifying-glass text-brand-600"></i>
                                        <span>Cek Nama Alamat Website Anda</span>
                                    </button>
                                </div>

                                <!-- Info tambahan & Harga -->
                                <div class="space-y-4 pt-4 border-t border-slate-100">
                                    <div class="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm font-bold text-slate-500">
                                        <span class="inline-flex items-center gap-1.5 text-slate-700"><i class="fa-solid fa-reply text-brand-600"></i> Dibalas cepat (&lt; 15 menit)</span>
                                        <span class="text-slate-300 hidden sm:inline">&bull;</span>
                                        <span class="inline-flex items-center gap-1.5 text-slate-700"><i class="fa-solid fa-clock text-brand-600"></i> Siap dalam 2–3 hari kerja</span>
                                        <span class="text-slate-300 hidden sm:inline">&bull;</span>
                                        <span class="inline-flex items-center gap-1.5 text-slate-700"><i class="fa-solid fa-shield-halved text-brand-600"></i> Harga jelas, tanpa biaya tersembunyi</span>
                                    </div>

                                    <div class="bg-brand-50/70 border border-brand-200/80 rounded-2xl p-4 sm:p-5 flex items-start gap-4">
                                        <div class="w-10 h-10 rounded-xl bg-brand-600 text-white font-black flex items-center justify-center text-lg flex-shrink-0 mt-0.5 shadow-sm">
                                            <i class="fa-solid fa-tag"></i>
                                        </div>
                                        <div>
                                            <div class="text-xs font-bold uppercase tracking-wider text-brand-700">Penawaran Transparan &amp; Lengkap</div>
                                            <div class="text-slate-900 font-black text-sm sm:text-base mt-0.5">Harga mulai dari <span class="text-brand-700 underline decoration-brand-500 decoration-2">Rp 1.250.000 per tahun</span> — sudah termasuk alamat website (.com / .id), tempat penyimpanan (cloud hosting), dan keamanan dasar (SSL).</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 3. Cocok untuk Usaha Apa Saja -->
                    <section class="py-16 sm:py-24 bg-slate-50 border-b border-slate-200/80 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="max-w-3xl mb-12 sm:mb-16">
                                <div class="flex items-center gap-3 mb-3">
                                    <div class="w-8 h-[2px] bg-brand-600"></div>
                                    <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">Fleksibel &amp; Multi-Industri</span>
                                </div>
                                <h2 class="text-2xl sm:text-4xl font-black text-slate-900 leading-tight mb-4">
                                    Berbagai Jenis Usaha <span class="bg-brand-600 text-white px-2 py-0.5 rounded italic font-bold -skew-x-2 inline-block">Bisa Pakai Ini</span>
                                </h2>
                                <p class="text-slate-600 text-base sm:text-lg leading-relaxed">
                                    Mulai dari usaha makanan, produk kerajinan tangan, jasa, sampai usaha yang jual barang ke usaha lain — kalau Anda butuh dipercaya orang baru, website ini membantu.
                                </p>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
                                ${[
                        { t: "Makanan & Minuman", d: "Kuliner lokal, catering, kafe, keripik nusantara, roti bakery & olahan sambal.", i: "fa-utensils" },
                        { t: "Produk & Kerajinan Lokal", d: "Batik artisan, rajut tangan, mebel kriya kayu, fashion & aksesoris cinderamata.", i: "fa-basket-shopping" },
                        { t: "Jasa (Servis, Konsultasi, dll)", d: "Servis bengkel, klinik, laundry, bimbingan belajar, fotografer & penyewaan alat.", i: "fa-screwdriving-wrench" },
                        { t: "Usaha yang Jual ke Toko Lain", d: "Supplier bahan baku, distributor hasil tani, konveksi seragam & kemasan grosir (B2B).", i: "fa-handshake" }
                    ].map(item => `
                                    <div class="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-brand-300 transition-all duration-300 flex flex-col justify-between">
                                        <div>
                                            <div class="w-14 h-14 rounded-2xl text-brand-600 bg-brand-50 border border-brand-200/60 flex items-center justify-center text-2xl mb-5 shadow-2xs">
                                                <i class="fa-solid ${item.i}"></i>
                                            </div>
                                            <h4 class="text-lg font-black text-slate-900 mb-2 leading-snug">${item.t}</h4>
                                            <p class="text-slate-600 text-sm leading-relaxed">${item.d}</p>
                                        </div>
                                        <div class="mt-6 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-bold text-brand-600">
                                            <i class="fa-solid fa-circle-check"></i>
                                            <span>Rekomendasi Siap Pakai</span>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </section>

                    <!-- 4. Masalah yang Sering Dialami -->
                    <section class="py-16 sm:py-24 bg-white border-b border-slate-100 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="max-w-3xl mb-12 sm:mb-16">
                                <div class="flex items-center gap-3 mb-3">
                                    <div class="w-8 h-[2px] bg-red-500"></div>
                                    <span class="text-red-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">Masalah di Lapangan</span>
                                </div>
                                <h2 class="text-2xl sm:text-4xl font-black text-slate-900 leading-tight mb-4">
                                    Sudah Aktif di Instagram, <span class="bg-red-600 text-white px-2 py-0.5 rounded italic font-bold -skew-x-2 inline-block">Tapi Masih Ada yang Ragu?</span>
                                </h2>
                                <p class="text-slate-600 text-base sm:text-lg leading-relaxed">
                                    Ini empat hal yang paling sering bikin usaha kecil susah dapat pesanan besar atau kerja sama jangka panjang.
                                </p>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
                                ${[
                        { n: "1", t: "Belum ada bukti yang bisa ditunjukkan", d: "Kalau ada yang mau kerja sama serius — misalnya toko besar, atau ikut program bantuan — mereka sering minta 'website resmi usaha'. Instagram atau kirim foto lewat WhatsApp saja biasanya tidak cukup untuk itu.", i: "fa-file-contract" },
                        { n: "2", t: "Info produk tersebar di mana-mana", d: "Foto di Instagram Story, harga di caption lama, daftar produk di chat WhatsApp yang sudah ketimbun. Orang jadi susah cari info, Anda juga capek jawab pertanyaan yang sama berulang-ulang.", i: "fa-images" },
                        { n: "3", t: "Tidak muncul waktu orang cari di Google", d: "Kalau ada yang ketik '[nama produk] [nama kota]' di Google, yang muncul malah usaha lain. Padahal produk Anda sama bagusnya, cuma belum 'kelihatan'.", i: "fa-magnifying-glass-chart" },
                        { n: "4", t: "Susah dipercaya orang yang belum kenal", d: "Kalau semua info usaha Anda cuma ada di media sosial, orang baru — apalagi yang mau beli dalam jumlah besar — jadi ragu apakah usaha ini benar-benar ada dan bisa dipercaya.", i: "fa-user-shield" }
                    ].map(m => `
                                    <div class="bg-slate-50/80 border border-slate-200 rounded-3xl p-6 sm:p-8 hover:border-red-300 hover:bg-white hover:shadow-md transition-all duration-300 relative overflow-hidden flex flex-col justify-between">
                                        <div>
                                            <div class="flex items-center justify-between mb-5">
                                                <div class="w-12 h-12 rounded-2xl bg-red-50 text-red-500 border border-red-100 flex items-center justify-center text-xl font-bold">
                                                    <i class="fa-solid ${m.i}"></i>
                                                </div>
                                                <span class="text-red-600 font-black text-xs bg-red-50 px-3 py-1 rounded-full border border-red-100">Kendala #${m.n}</span>
                                            </div>
                                            <h4 class="text-xl font-black text-slate-900 mb-3 leading-snug">${m.t}</h4>
                                            <p class="text-slate-600 text-sm sm:text-base leading-relaxed">${m.d}</p>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </section>

                    <!-- 5. Yang Kami Bantu (6 Solusi HatiTiga) -->
                    <section class="py-16 sm:py-24 bg-slate-900 text-white relative overflow-hidden font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                            <div class="max-w-3xl mb-12 sm:mb-16">
                                <div class="flex items-center gap-3 mb-3">
                                    <div class="w-8 h-[2px] bg-brand-500"></div>
                                    <span class="text-brand-400 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">Yang Kami Bantu</span>
                                </div>
                                <h2 class="text-2xl sm:text-4xl lg:text-5xl font-black text-white leading-tight mb-4">
                                    Dari "Susah Dipercaya" Jadi <span class="text-brand-400 font-extrabold">"Gampang Dipercaya"</span>
                                </h2>
                                <p class="text-slate-300 text-base sm:text-lg leading-relaxed">
                                    Kami merangkum semua kelebihan teknologi internet berkelas dunia ke dalam solusi sederhana yang langsung siap Anda pakai:
                                </p>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                                ${[
                        { n: "1", t: "Alamat website sendiri", d: "Contohnya namausaha.com. Ini seperti alamat rumah, tapi untuk usaha Anda di internet. Bisa dicantumkan di kartu nama atau di bio Instagram supaya kelihatan lebih meyakinkan.", i: "fa-globe" },
                        { n: "2", t: "Daftar produk yang rapi", d: "Satu halaman berisi semua produk Anda — foto, harga, dan tombol pesan. Orang tidak perlu scroll Instagram lama-lama buat cari info.", i: "fa-table-list" },
                        { n: "3", t: "Tombol pesan langsung ke WhatsApp", d: "Orang isi form singkat, lalu pesanannya langsung masuk ke WhatsApp Anda — lengkap dengan info yang mereka butuhkan. Anda belum perlu ribet pasang sistem pembayaran online.", i: "fa-brands fa-whatsapp" },
                        { n: "4", t: "Supaya muncul waktu dicari di Google", d: "Kami siapkan website Anda supaya punya kesempatan lebih besar ditemukan saat orang mencari produk Anda di Google — bukan janji langsung nomor satu, tapi fondasi yang benar dari awal.", i: "fa-magnifying-glass" },
                        { n: "5", t: "Halaman info usaha & surat izin (kalau perlu)", d: "Tempat menampilkan NIB (surat izin usaha) atau sertifikat lain, supaya orang bisa langsung cek tanpa harus tanya-tanya dulu.", i: "fa-certificate" },
                        { n: "6", t: "Desain Siap Pakai & Bimbingan Penggunaan", d: "Tidak perlu paham coding atau rumitnya teknik pemrograman. Tim HatiTiga mendampingi Anda sampai paham cara menggunakannya dengan mudah.", i: "fa-handshake-angle" }
                    ].map(s => `
                                    <div class="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-8 hover:border-brand-500/60 hover:bg-slate-800 transition duration-300 flex flex-col justify-between group shadow-md">
                                        <div>
                                            <div class="flex items-center justify-between mb-6">
                                                <div class="w-12 h-12 rounded-2xl bg-brand-500/10 text-brand-400 border border-brand-500/30 flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                                                    <i class="fa-solid ${s.i}"></i>
                                                </div>
                                                <span class="text-slate-400 font-mono text-sm font-black">0${s.n}</span>
                                            </div>
                                            <h4 class="text-xl font-black text-white mb-3 leading-snug">${s.t}</h4>
                                            <p class="text-slate-300 text-sm leading-relaxed">${s.d}</p>
                                        </div>
                                        <div class="mt-6 pt-4 border-t border-slate-700/60 flex items-center text-xs font-bold text-brand-400">
                                            <i class="fa-solid fa-check mr-2"></i> Sudah Termasuk Dalam Paket
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </section>

                    <!-- 6. Bagaimana Orang Menemukan Usaha Anda (4 Langkah Customer Journey) -->
                    <section class="py-16 sm:py-24 bg-slate-50 border-b border-slate-200/80 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="text-center max-w-3xl mx-auto mb-16">
                                <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase block mb-2">Alur Pembeli</span>
                                <h2 class="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">
                                    Empat Langkah dari "Cari di Google" sampai <span class="bg-brand-600 text-white px-2 py-0.5 rounded italic font-bold -skew-x-2 inline-block">Jadi Pelanggan Tetap</span>
                                </h2>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative">
                                ${[
                        { n: "1", t: "Mencari di Internet", d: "Orang ketik nama produk + nama kota di Google, atau lihat link website Anda dari media sosial.", i: "fa-magnifying-glass-location" },
                        { n: "2", t: "Melihat-lihat Produk", d: "Mereka buka website Anda, lihat foto produk yang rapi, cek info usaha, lalu memutuskan mau pesan atau tidak.", i: "fa-shop" },
                        { n: "3", t: "Menghubungi lewat WhatsApp", d: "Klik tombol pesan, isi form singkat, chat langsung masuk ke WhatsApp Anda — orang tidak perlu lagi tanya 'kak, ada katalognya?'", i: "fa-comments-dollar" },
                        { n: "4", t: "Pesan Lagi & Rekomendasi", d: "Kalau puas, mereka akan pesan lagi dan kasih tahu teman-temannya. Website ini bekerja terus, bahkan saat Anda sedang istirahat.", i: "fa-award" }
                    ].map((step, idx) => `
                                    <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs relative flex flex-col justify-between group hover:border-brand-500 transition-all">
                                        <div class="absolute -top-3 left-6 w-8 h-8 rounded-full bg-brand-600 text-white font-black text-sm flex items-center justify-center shadow-md">
                                            ${step.n}
                                        </div>
                                        <div class="mt-4">
                                            <div class="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 border border-brand-100 flex items-center justify-center text-xl mb-4 group-hover:scale-110 transition">
                                                <i class="fa-solid ${step.i}"></i>
                                            </div>
                                            <h4 class="text-lg font-black text-slate-900 mb-2">${step.t}</h4>
                                            <p class="text-slate-600 text-sm leading-relaxed">${step.d}</p>
                                        </div>
                                        ${idx < 3 ? `
                                            <div class="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center text-xs shadow-xs">
                                                <i class="fa-solid fa-chevron-right"></i>
                                            </div>
                                        ` : ''}
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </section>

                    <!-- 7. Cerita dari Usaha Lain (Studi Kasus / Testimoni Nyata) -->
                    <section class="py-16 sm:py-24 bg-white border-b border-slate-100 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="max-w-3xl mb-12 sm:mb-16">
                                <div class="flex items-center gap-3 mb-3">
                                    <div class="w-8 h-[2px] bg-brand-600"></div>
                                    <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase">Cerita dari Usaha Lain</span>
                                </div>
                                <h2 class="text-2xl sm:text-4xl font-black text-slate-900 leading-tight mb-4">
                                    Mereka Sudah Membuktikannya: Usaha Lokal, <span class="bg-brand-600 text-white px-2 py-0.5 rounded italic font-bold -skew-x-2 inline-block">Kredibilitas Maksimal.</span>
                                </h2>
                                <p class="text-slate-600 text-base sm:text-lg leading-relaxed">
                                    Simak bagaimana pemilik usaha UMKM merasakan perubahan riil setelah memiliki website profesional mandiri dari HatiTiga.
                                </p>
                            </div>

                            <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                <div class="bg-slate-50 border border-slate-200/80 rounded-3xl p-8 shadow-sm hover:border-brand-300 transition flex flex-col justify-between relative overflow-hidden">
                                    <div>
                                        <div class="flex items-center gap-1 text-amber-500 text-sm mb-4">
                                            <i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i>
                                        </div>
                                        <p class="text-slate-800 font-medium text-base sm:text-lg italic leading-relaxed mb-6">
                                            "Dulu tiap hari capek balas chat minta katalog foto kue di WA sampai tertimbun. Sejak pakai Web HatiTiga, pembeli tinggal klik link di bio IG, langsung pilih kue dan pesan otomatis ke WA. Kemarin baru tembus pesanan katering dari kantor instansi pemerintah karena ada website resmi yang menampilkan surat izin usaha!"
                                        </p>
                                    </div>
                                    <div class="pt-4 border-t border-slate-200/80 flex items-center justify-between">
                                        <div>
                                            <h4 class="font-black text-slate-900 text-base">Ibu Hj. Sarah Indah</h4>
                                            <p class="text-slate-500 text-xs mt-0.5">Pemilik Dapur Kue &amp; Katering Mama Sari (Bandung)</p>
                                        </div>
                                        <span class="px-3 py-1 bg-brand-50 text-brand-700 border border-brand-200/60 text-[10px] font-black uppercase rounded-full">Makanan &amp; Minuman</span>
                                    </div>
                                </div>

                                <div class="bg-slate-50 border border-slate-200/80 rounded-3xl p-8 shadow-sm hover:border-brand-300 transition flex flex-col justify-between relative overflow-hidden">
                                    <div>
                                        <div class="flex items-center gap-1 text-amber-500 text-sm mb-4">
                                            <i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i>
                                        </div>
                                        <p class="text-slate-800 font-medium text-base sm:text-lg italic leading-relaxed mb-6">
                                            "Awalnya ragu buat web karena ngerasa gaptek dan takut biayanya jutaan. Pas konsultasi ke tim HatiTiga, ternyata diarahkan dengan bahasa yang gampang dan dalam 3 hari web langsung aktif! Bulan lalu pembeli dari Jakarta nemu usaha kami pas searching di Google, langsung deal order partisi kayu hotel!"
                                        </p>
                                    </div>
                                    <div class="pt-4 border-t border-slate-200/80 flex items-center justify-between">
                                        <div>
                                            <h4 class="font-black text-slate-900 text-base">Pak Hendro Wijaya</h4>
                                            <p class="text-slate-500 text-xs mt-0.5">Owner Kriya Kayu &amp; Mebel Mandiri (Jepara)</p>
                                        </div>
                                        <span class="px-3 py-1 bg-brand-50 text-brand-700 border border-brand-200/60 text-[10px] font-black uppercase rounded-full">Kerajinan Lokal</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 8. Cara Kerjanya (4 Langkah Pembuatan) -->
                    <section class="py-16 sm:py-24 bg-slate-900 text-white font-sans relative overflow-hidden">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                            <div class="text-center max-w-3xl mx-auto mb-16">
                                <span class="text-brand-400 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase block mb-2">Cara Kerja Kami</span>
                                <h2 class="text-3xl sm:text-5xl font-black text-white leading-tight">
                                    Dari Pesan Sampai <span class="text-brand-400 underline decoration-wavy decoration-2">Website Anda Jadi</span>
                                </h2>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                                ${[
                        { n: "1", t: "Ngobrol Dulu", d: "Ceritakan usaha Anda lewat WhatsApp. Kami bantu cari tahu apa yang paling Anda butuhkan tanpa dipungut biaya (gratis konsultasi)." },
                        { n: "2", t: "Pilih Nama & Paket", d: "Kami cek apakah nama yang Anda mau (misal: namausaha.com) masih tersedia, lalu Anda pilih paket dan bayar sekali untuk setahun penuh." },
                        { n: "3", t: "Kami Kerjakan Cepat", d: "Website disiapkan sesuai foto produk dan info yang Anda kirim. Perkiraan waktu selesai: hanya 2 sampai 3 hari kerja (sangat rapi & profesional)." },
                        { n: "4", t: "Website Siap Pakai", d: "Website Anda langsung online! Untuk update produk atau info, bisa update sendiri di panel gampang atau langsung berkonsultasi dengan tim kami." }
                    ].map(c => `
                                    <div class="bg-slate-800 border border-slate-700 p-7 rounded-3xl relative flex flex-col justify-between hover:border-brand-500/50 transition">
                                        <div class="w-10 h-10 rounded-xl bg-brand-600 text-white font-black flex items-center justify-center text-lg mb-5 shadow-sm">
                                            ${c.n}
                                        </div>
                                        <h4 class="text-xl font-bold text-white mb-3">${c.t}</h4>
                                        <p class="text-slate-300 text-sm leading-relaxed">${c.d}</p>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </section>

                    <!-- 9. Kenapa Pilih HatiTiga -->
                    <section class="py-16 sm:py-20 bg-slate-950 text-white font-sans relative overflow-hidden border-t border-slate-800">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="max-w-4xl mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-12 shadow-xl relative overflow-hidden">
                                <div class="inline-flex items-center gap-2 px-3 py-1 bg-brand-500/10 border border-brand-500/30 text-brand-400 rounded-lg text-xs font-black uppercase tracking-wider mb-6">
                                    <i class="fa-solid fa-heart text-brand-500"></i> Nilai Lebih HatiTiga webdagang
                                </div>
                                <h3 class="text-2xl sm:text-4xl font-black text-white mb-8 leading-tight">
                                    Kenapa Usaha Kecil &amp; Berkembang <span class="text-brand-400">Paling Cocok Bersama Kami?</span>
                                </h3>

                                <div class="space-y-6">
                                    <div class="flex items-start gap-4 p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60">
                                        <div class="w-10 h-10 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center text-lg flex-shrink-0 mt-0.5"><i class="fa-solid fa-wallet"></i></div>
                                        <div>
                                            <h4 class="text-lg font-bold text-white mb-1">Bayar sesuai kebutuhan</h4>
                                            <p class="text-slate-300 text-sm leading-relaxed">Anda tidak perlu bayar paket besar untuk fitur yang belum kepakai. Mulai dari yang perlu dulu dengan harga transparan.</p>
                                        </div>
                                    </div>
                                    <div class="flex items-start gap-4 p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60">
                                        <div class="w-10 h-10 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center text-lg flex-shrink-0 mt-0.5"><i class="fa-brands fa-whatsapp"></i></div>
                                        <div>
                                            <h4 class="text-lg font-bold text-white mb-1">Langsung ngobrol dengan yang mengerjakan</h4>
                                            <p class="text-slate-300 text-sm leading-relaxed">Bukan lewat sistem tiket robot yang antre lama. Anda terhubung dengan manusia pembimbing teknis yang siap membantu Anda di WhatsApp.</p>
                                        </div>
                                    </div>
                                    <div class="flex items-start gap-4 p-4 rounded-2xl bg-slate-800/60 border border-slate-700/60">
                                        <div class="w-10 h-10 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center text-lg flex-shrink-0 mt-0.5"><i class="fa-solid fa-arrow-trend-up"></i></div>
                                        <div>
                                            <h4 class="text-lg font-bold text-white mb-1">Bisa berkembang nanti</h4>
                                            <p class="text-slate-300 text-sm leading-relaxed">Kalau usaha Anda makin besar dan butuh toko online keranjang belanja atau sistem khusus, tinggal upgrade, tidak perlu pindah atau bikin ulang dari nol.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- 10. Beda HatiTiga dengan Pilihan Lain (Tabel Perbandingan) -->
                    <section class="py-16 sm:py-24 bg-slate-50 border-b border-slate-200/80 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
                                <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase block mb-2">Komparasi Platform</span>
                                <h2 class="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">
                                    Linktree, Wix, atau Marketplace? <span class="bg-brand-600 text-white px-2 py-0.5 rounded italic font-bold -skew-x-2 inline-block">Ini Bedanya.</span>
                                </h2>
                                <p class="text-slate-600 text-sm sm:text-base mt-2">Lihat mengapa memiliki website independen di HatiTiga memberi kebebasan dan kredibilitas terbaik.</p>
                            </div>

                            <div class="overflow-x-auto">
                                <table class="w-full bg-white rounded-3xl shadow-sm border border-slate-200/80 overflow-hidden min-w-[700px] text-left">
                                    <thead>
                                        <tr class="bg-slate-100/80 border-b border-slate-200 text-slate-900 font-black text-sm">
                                            <th class="py-5 px-6 w-1/4">Yang Dibandingkan</th>
                                            <th class="py-5 px-6 bg-brand-600 text-white w-1/4 text-base shadow-inner">HatiTiga webdagang ⭐</th>
                                            <th class="py-5 px-6 w-1/6">Linktree / Bio</th>
                                            <th class="py-5 px-6 w-1/6">Wix / Google Sites</th>
                                            <th class="py-5 px-6 w-1/6">Marketplace</th>
                                        </tr>
                                    </thead>
                                    <tbody class="divide-y divide-slate-100 text-sm">
                                        <tr>
                                            <td class="py-4 px-6 font-bold text-slate-800">Punya alamat website sendiri</td>
                                            <td class="py-4 px-6 bg-brand-50/50 font-extrabold text-brand-950"><i class="fa-solid fa-check text-brand-600 mr-1.5"></i> Sudah termasuk (.com / .id)</td>
                                            <td class="py-4 px-6 text-slate-500">Tidak bisa</td>
                                            <td class="py-4 px-6 text-slate-500">Bayar terpisah</td>
                                            <td class="py-4 px-6 text-slate-500">Numpang di alamat marketplace</td>
                                        </tr>
                                        <tr>
                                            <td class="py-4 px-6 font-bold text-slate-800">Dipercaya untuk kerja sama besar</td>
                                            <td class="py-4 px-6 bg-brand-50/50 font-extrabold text-brand-950"><i class="fa-solid fa-check text-brand-600 mr-1.5"></i> Bisa dipakai untuk proposal resmi</td>
                                            <td class="py-4 px-6 text-slate-500">Kurang diakui</td>
                                            <td class="py-4 px-6 text-slate-500">Tergantung hasil bikin sendiri</td>
                                            <td class="py-4 px-6 text-slate-500">Terlihat seperti toko biasa</td>
                                        </tr>
                                        <tr>
                                            <td class="py-4 px-6 font-bold text-slate-800">Peluang muncul di Google</td>
                                            <td class="py-4 px-6 bg-brand-50/50 font-extrabold text-brand-950"><i class="fa-solid fa-check text-brand-600 mr-1.5"></i> Sudah disiapkan dari awal</td>
                                            <td class="py-4 px-6 text-slate-500">Susah muncul</td>
                                            <td class="py-4 px-6 text-slate-500">Harus atur sendiri</td>
                                            <td class="py-4 px-6 text-slate-500">Cuma muncul di dalam marketplace saja</td>
                                        </tr>
                                        <tr>
                                            <td class="py-4 px-6 font-bold text-slate-800">Data pelanggan milik siapa</td>
                                            <td class="py-4 px-6 bg-brand-50/50 font-extrabold text-brand-950"><i class="fa-solid fa-check text-brand-600 mr-1.5"></i> Milik Anda sepenuhnya</td>
                                            <td class="py-4 px-6 text-slate-500">Terbatas</td>
                                            <td class="py-4 px-6 text-slate-500">Milik Anda</td>
                                            <td class="py-4 px-6 text-slate-500">Dikuasai pihak marketplace</td>
                                        </tr>
                                        <tr>
                                            <td class="py-4 px-6 font-bold text-slate-800">Biaya jangka panjang</td>
                                            <td class="py-4 px-6 bg-brand-50/50 font-extrabold text-brand-950"><i class="fa-solid fa-check text-brand-600 mr-1.5"></i> Flat per tahun &amp; transparan</td>
                                            <td class="py-4 px-6 text-slate-500">Gratis tapi terbatas</td>
                                            <td class="py-4 px-6 text-slate-500">Nambah-nambah terus</td>
                                            <td class="py-4 px-6 text-slate-600 font-bold">Kena potongan tiap transaksi</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </section>

                    <!-- 11. Pertanyaan yang Sering Ditanya (FAQ Khusus UMKM) -->
                    <section class="py-16 sm:py-24 bg-white border-b border-slate-100 font-sans">
                        <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="text-center mb-16">
                                <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] md:text-xs uppercase block mb-2">Tanya Jawab UMKM</span>
                                <h2 class="text-3xl sm:text-4xl font-black text-slate-900 mb-4">Pertanyaan yang Sering Ditanya</h2>
                                <p class="text-base text-slate-600">Jawaban jujur untuk pertanyaan yang paling sering ditanyakan calon klien lewat WhatsApp.</p>
                            </div>

                            <div class="space-y-4">
                                ${faqs.map((f, i) => `
                                    <div class="bg-slate-50/80 rounded-2xl border border-slate-200/80 overflow-hidden transition-all duration-300 hover:border-brand-300">
                                        <button class="w-full text-left px-6 py-5 font-bold text-slate-900 flex justify-between items-center focus:outline-none text-base sm:text-lg" onclick="document.getElementById('umkm-faq-${i}').classList.toggle('hidden'); this.querySelector('.fa-chevron-down').classList.toggle('rotate-180');">
                                            <span class="pr-6 font-extrabold">${f.q}</span>
                                            <i class="fa-solid fa-chevron-down text-brand-600 transition-transform duration-300"></i>
                                        </button>
                                        <div id="umkm-faq-${i}" class="hidden px-6 pb-6 text-slate-600 text-sm sm:text-base leading-relaxed border-t border-slate-200/50 pt-4 font-normal">
                                            ${f.a}
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </section>

                    <!-- 12. Rekomendasi Desain Siap Pakai -->
                    <section class="py-16 sm:py-24 bg-slate-50 border-b border-slate-200 font-sans">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div class="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
                                <div>
                                    <div class="flex items-center gap-3 mb-3">
                                        <div class="w-8 h-[2px] bg-brand-600"></div>
                                        <span class="text-brand-600 font-bold tracking-[0.2em] text-[11px] uppercase">Rekomendasi Desain Siap Pakai</span>
                                    </div>
                                    <h3 class="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">
                                        Koleksi Desain untuk <span class="bg-brand-600 text-white px-2 py-0.5 rounded italic font-bold -skew-x-2 inline-block">UMKM &amp; Usaha Lokal</span>
                                    </h3>
                                    <p class="text-slate-500 text-sm sm:text-base mt-2">Pilih dari katalog desain di bawah ini, siap ganti nama usaha, logo, dan daftar produk Anda.</p>
                                </div>
                                <button onclick="appState.filter.category='Company Profile'; navigate('templates');" class="px-6 py-3.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold rounded-xl transition text-sm flex items-center gap-2 whitespace-nowrap self-start md:self-auto shadow-xs">
                                    <span>Lihat Semua Template UMKM</span>
                                    <i class="fa-solid fa-arrow-right"></i>
                                </button>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
                                ${umkmTemplates.map(tpl => components.templateCard(tpl)).join('')}
                            </div>
                        </div>
                    </section>

                    <!-- 13. Ajakan Terakhir (Bottom CTA) -->
                    <section class="py-16 sm:py-24 bg-slate-900 text-white text-center relative overflow-hidden font-sans">
                        <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                            <h2 class="text-3xl sm:text-5xl font-black mb-4 leading-tight">Saatnya Usaha Anda Ditemukan dan Dipercaya Orang Lain.</h2>
                            <p class="text-slate-300 text-base sm:text-xl mb-10 max-w-2xl mx-auto">Tanya-tanya dulu gratis lewat WhatsApp, atau langsung cek apakah nama website yang Anda mau masih tersedia.</p>
                            
                            <div class="flex flex-col sm:flex-row items-center justify-center gap-4">
                                <button onclick="openWhatsApp('Halo Tim HatiTiga, saya tertarik mau tanya-tanya gratis tentang pembuatan website untuk usaha saya.')" class="w-full sm:w-auto px-10 py-5 bg-brand-600 hover:bg-brand-500 text-white font-black text-lg sm:text-xl rounded-2xl transition-all duration-300 shadow-xl hover:scale-105 active:scale-95 inline-flex items-center justify-center gap-3 group">
                                    <i class="fa-brands fa-whatsapp text-2xl text-white"></i>
                                    <span>Tanya-Tanya Gratis &rarr;</span>
                                </button>
                                <button onclick="navigate('templates')" class="w-full sm:w-auto px-8 py-5 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-lg sm:text-xl rounded-2xl transition flex items-center justify-center gap-2.5">
                                    <i class="fa-solid fa-magnifying-glass text-brand-400 text-xl"></i>
                                    <span>Cek Nama Website</span>
                                </button>
                            </div>
                        </div>
                    </section>
                `;
            }
        };

// Expose globally
if (typeof window !== 'undefined') {
    window.components = components;
    window.pages = pages;
    window.LandingPages = pages;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { components, pages };
}
