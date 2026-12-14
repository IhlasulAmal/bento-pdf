import { ILOVEPDF_ICONS } from './config/ilovepdf-icons.js';
import { initUploadedPdfPreview } from './utils/uploaded-pdf-preview.js';

document.addEventListener('DOMContentLoaded', () => {
  initUploadedPdfPreview();
  const allToolsBtn = document.getElementById('fpc-all-tools-btn');
  const megaMenu = document.getElementById('fpc-mega-menu');
  const convertBtn = document.getElementById('fpc-convert-btn');
  const convertMenu = document.getElementById('fpc-convert-menu');
  const header = document.getElementById('fpc-header');

  let hoverCloseTimer: number | undefined;
  let lastHoverOpenTime = 0;
  let convertCloseTimer: number | undefined;
  let lastConvertHoverTime = 0;

  const setConvertMenuOpen = (open: boolean) => {
    if (!convertBtn || !convertMenu) return;
    convertMenu.hidden = !open;
    convertBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  const setMegaMenuOpen = (open: boolean) => {
    if (!allToolsBtn || !megaMenu) return;
    if (open) setConvertMenuOpen(false);
    megaMenu.hidden = !open;
    allToolsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  if (allToolsBtn && megaMenu && header) {
    allToolsBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      const isOpen = allToolsBtn.getAttribute('aria-expanded') === 'true';
      if (isOpen && Date.now() - lastHoverOpenTime < 350) {
        return;
      }
      setMegaMenuOpen(!isOpen);
    });

    allToolsBtn.addEventListener('mouseenter', () => {
      window.clearTimeout(hoverCloseTimer);
      if (allToolsBtn.getAttribute('aria-expanded') !== 'true') {
        lastHoverOpenTime = Date.now();
      }
      setMegaMenuOpen(true);
    });

    megaMenu.addEventListener('mouseenter', () => {
      window.clearTimeout(hoverCloseTimer);
    });

    const scheduleClose = () => {
      window.clearTimeout(hoverCloseTimer);
      hoverCloseTimer = window.setTimeout(() => {
        setMegaMenuOpen(false);
      }, 150);
    };

    allToolsBtn.addEventListener('mouseleave', scheduleClose);
    megaMenu.addEventListener('mouseleave', scheduleClose);
  }

  if (convertBtn && convertMenu && header) {
    convertBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      const isOpen = convertBtn.getAttribute('aria-expanded') === 'true';
      if (isOpen && Date.now() - lastConvertHoverTime < 350) {
        return;
      }
      if (!isOpen) setMegaMenuOpen(false);
      setConvertMenuOpen(!isOpen);
    });

    convertBtn.addEventListener('mouseenter', () => {
      window.clearTimeout(convertCloseTimer);
      if (convertBtn.getAttribute('aria-expanded') !== 'true') {
        lastConvertHoverTime = Date.now();
      }
      setMegaMenuOpen(false);
      setConvertMenuOpen(true);
    });

    convertMenu.addEventListener('mouseenter', () => {
      window.clearTimeout(convertCloseTimer);
    });

    const scheduleConvertClose = () => {
      window.clearTimeout(convertCloseTimer);
      convertCloseTimer = window.setTimeout(() => {
        setConvertMenuOpen(false);
      }, 150);
    };

    convertBtn.addEventListener('mouseleave', scheduleConvertClose);
    convertMenu.addEventListener('mouseleave', scheduleConvertClose);
  }

  if (header) {
    document.addEventListener('click', (event) => {
      const target = event.target as Node;
      if (!header.contains(target)) {
        setMegaMenuOpen(false);
        setConvertMenuOpen(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (megaMenu && !megaMenu.hidden) {
          setMegaMenuOpen(false);
          allToolsBtn?.focus();
        }
        if (convertMenu && !convertMenu.hidden) {
          setConvertMenuOpen(false);
          convertBtn?.focus();
        }
      }
    });
  }

  // Highlight active top-nav link
  const currentPath = window.location.pathname;
  const navLinks = document.querySelectorAll<HTMLAnchorElement>(
    '.fpc-ilove-link[data-nav-match]'
  );
  navLinks.forEach((link) => {
    const match = link.dataset.navMatch;
    if (match && currentPath.includes(match)) {
      link.classList.add('is-active');
    }
  });

  // Mobile Accordion Drawer
  const mobileMenuButton = document.getElementById('mobile-menu-button');
  const mobileDrawer = document.getElementById('fpc-mobile-drawer');
  const mobileCloseBtn = document.getElementById('fpc-mobile-close');

  const setDrawerOpen = (open: boolean) => {
    if (!mobileDrawer || !mobileMenuButton) return;
    mobileDrawer.hidden = !open;
    mobileMenuButton.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.style.overflow = open ? 'hidden' : '';
  };

  if (mobileMenuButton && mobileDrawer) {
    mobileMenuButton.addEventListener('click', () => {
      const isOpen = mobileMenuButton.getAttribute('aria-expanded') === 'true';
      setDrawerOpen(!isOpen);
    });

    mobileCloseBtn?.addEventListener('click', () => {
      setDrawerOpen(false);
      mobileMenuButton.focus();
    });

    // Accordion toggles inside drawer
    const accButtons =
      mobileDrawer.querySelectorAll<HTMLButtonElement>('.fpc-acc-btn');
    accButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const isExpanded = btn.getAttribute('aria-expanded') === 'true';
        const panel = btn.nextElementSibling as HTMLElement | null;

        // Collapse other panels
        accButtons.forEach((otherBtn) => {
          if (otherBtn !== btn) {
            otherBtn.setAttribute('aria-expanded', 'false');
            const otherPanel =
              otherBtn.nextElementSibling as HTMLElement | null;
            if (otherPanel) otherPanel.hidden = true;
          }
        });

        btn.setAttribute('aria-expanded', (!isExpanded).toString());
        if (panel) panel.hidden = isExpanded;
      });
    });

    // Close drawer when clicking a tool link
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawerOpen(false));
    });
  }

  // Dynamic Hero Tool Carousel (auto-rotates when idle, swipe/drag & arrow navigation)
  const carousel = document.getElementById('fpc-hero-carousel');
  const viewport = document.getElementById('fpc-carousel-viewport');
  const slideEl = document.getElementById('fpc-carousel-slide');
  const categoryEl = document.getElementById('fpc-carousel-category');
  const iconLinkEl = document.getElementById(
    'fpc-carousel-icon-link'
  ) as HTMLAnchorElement | null;
  const iconEl = document.getElementById('fpc-carousel-icon');
  const titleEl = document.getElementById('fpc-carousel-title');
  const descEl = document.getElementById('fpc-carousel-desc');
  const ctaEl = document.getElementById(
    'fpc-carousel-cta'
  ) as HTMLAnchorElement | null;
  const ctaTextEl = document.getElementById('fpc-carousel-cta-text');
  const prevBtn = document.getElementById('fpc-carousel-prev');
  const nextBtn = document.getElementById('fpc-carousel-next');
  const dotsContainer = document.getElementById('fpc-carousel-dots');

  if (
    carousel &&
    viewport &&
    slideEl &&
    categoryEl &&
    iconLinkEl &&
    iconEl &&
    titleEl &&
    descEl &&
    ctaEl &&
    ctaTextEl &&
    dotsContainer
  ) {
    const basePrefix = (ctaEl.getAttribute('href') || '').replace(
      /merge-pdf\.html$/,
      ''
    );

    const featuredTools = [
      {
        name: 'Merge PDF',
        category: 'Organize',
        href: 'merge-pdf.html',
        desc: 'Combine multiple PDF files into a single document.',
      },
      {
        name: 'Word to PDF',
        category: 'Convert to PDF',
        href: 'word-to-pdf.html',
        desc: 'Convert DOCX and DOC files to PDF directly in your browser.',
      },
      {
        name: 'Compress PDF',
        category: 'Optimize',
        href: 'compress-pdf.html',
        desc: 'Reduce PDF file size on your device without losing readability.',
      },
      {
        name: 'PDF to Word',
        category: 'Convert from PDF',
        href: 'pdf-to-word.html',
        desc: 'Extract editable Word documents from any PDF without uploading.',
      },
      {
        name: 'Split PDF',
        category: 'Organize',
        href: 'split-pdf.html',
        desc: 'Extract specific pages or separate a large PDF into smaller files.',
      },
      {
        name: 'Edit PDF Text',
        category: 'Edit & Annotate',
        href: 'edit-pdf-text.html',
        desc: 'Modify text, add annotations, and update PDF content directly.',
      },
      {
        name: 'JPG to PDF',
        category: 'Convert to PDF',
        href: 'jpg-to-pdf.html',
        desc: 'Convert JPG, PNG, or scanned photos into a clean PDF document.',
      },
      {
        name: 'Sign PDF',
        category: 'Secure PDF',
        href: 'sign-pdf.html',
        desc: 'Draw, type, or upload your signature and place it on any page.',
      },
      {
        name: 'PDF to JPG',
        category: 'Convert from PDF',
        href: 'pdf-to-jpg.html',
        desc: 'Export PDF pages as JPG images.',
      },
      {
        name: 'Protect PDF',
        category: 'Secure PDF',
        href: 'protect-pdf.html',
        desc: 'Encrypt sensitive PDF files with a password before sharing.',
      },
    ];

    let currentIndex = 0;
    let autoTimer: number | undefined;
    let isHovered = false;
    let isDragging = false;
    let pointerStartX = 0;
    let dragDeltaX = 0;
    let activePointerId: number | null = null;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const dotButtons: HTMLButtonElement[] = featuredTools.map((tool, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'fpc-carousel-dot';
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', `Show ${tool.name}`);
      dot.addEventListener('click', () => {
        const dir = index >= currentIndex ? 1 : -1;
        goToSlide(index, dir);
        resetAutoRotate();
      });
      dotsContainer.appendChild(dot);
      return dot;
    });

    const renderSlide = (
      index: number,
      direction: 1 | -1 = 1,
      animate = true
    ) => {
      const tool = featuredTools[index];
      const fullHref = `${basePrefix}${tool.href}`;

      const applyContent = () => {
        categoryEl.textContent = tool.category;
        iconEl.innerHTML = ILOVEPDF_ICONS[tool.name] || '';
        iconLinkEl.href = fullHref;
        iconLinkEl.setAttribute('aria-label', `Open ${tool.name}`);
        titleEl.textContent = tool.name;
        descEl.textContent = tool.desc;
        ctaEl.href = fullHref;
        ctaTextEl.textContent = `Open ${tool.name}`;

        dotButtons.forEach((dot, i) => {
          const active = i === index;
          dot.classList.toggle('is-active', active);
          dot.setAttribute('aria-selected', active ? 'true' : 'false');
        });
      };

      if (!animate || prefersReducedMotion) {
        applyContent();
        slideEl.style.transform = 'translateX(0)';
        slideEl.style.opacity = '1';
        return;
      }

      slideEl.style.opacity = '0';
      slideEl.style.transform = `translateX(${direction * -24}px)`;

      window.setTimeout(() => {
        applyContent();
        slideEl.classList.add('is-dragging');
        slideEl.style.transform = `translateX(${direction * 24}px)`;
        void slideEl.offsetWidth;
        slideEl.classList.remove('is-dragging');
        slideEl.style.transform = 'translateX(0)';
        slideEl.style.opacity = '1';
      }, 110);
    };

    const goToSlide = (
      targetIndex: number,
      direction: 1 | -1 = 1,
      animate = true
    ) => {
      const total = featuredTools.length;
      currentIndex = ((targetIndex % total) + total) % total;
      renderSlide(currentIndex, direction, animate);
    };

    const stopAutoRotate = () => {
      if (autoTimer !== undefined) {
        window.clearInterval(autoTimer);
        autoTimer = undefined;
      }
    };

    const startAutoRotate = () => {
      stopAutoRotate();
      if (prefersReducedMotion || isHovered || isDragging) return;
      autoTimer = window.setInterval(() => {
        goToSlide(currentIndex + 1, 1, true);
      }, 4200);
    };

    const resetAutoRotate = () => {
      stopAutoRotate();
      startAutoRotate();
    };

    prevBtn?.addEventListener('click', () => {
      goToSlide(currentIndex - 1, -1, true);
      resetAutoRotate();
    });

    nextBtn?.addEventListener('click', () => {
      goToSlide(currentIndex + 1, 1, true);
      resetAutoRotate();
    });

    carousel.addEventListener('mouseenter', () => {
      isHovered = true;
      stopAutoRotate();
    });
    carousel.addEventListener('mouseleave', () => {
      isHovered = false;
      startAutoRotate();
    });

    carousel.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToSlide(currentIndex - 1, -1, true);
        resetAutoRotate();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToSlide(currentIndex + 1, 1, true);
        resetAutoRotate();
      }
    });

    viewport.addEventListener('pointerdown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      isDragging = true;
      activePointerId = e.pointerId;
      pointerStartX = e.clientX;
      dragDeltaX = 0;
      viewport.classList.add('is-dragging');
      slideEl.classList.add('is-dragging');
      viewport.setPointerCapture(e.pointerId);
      stopAutoRotate();
    });

    viewport.addEventListener('pointermove', (e) => {
      if (!isDragging || e.pointerId !== activePointerId) return;
      dragDeltaX = e.clientX - pointerStartX;
      const clamped = Math.max(-120, Math.min(120, dragDeltaX));
      slideEl.style.transform = `translateX(${clamped}px)`;
      slideEl.style.opacity = `${Math.max(0.45, 1 - Math.abs(clamped) / 220)}`;
    });

    const finishDrag = (e: PointerEvent) => {
      if (!isDragging || e.pointerId !== activePointerId) return;
      isDragging = false;
      activePointerId = null;
      viewport.classList.remove('is-dragging');
      slideEl.classList.remove('is-dragging');

      if (Math.abs(dragDeltaX) >= 45) {
        const direction: 1 | -1 = dragDeltaX < 0 ? 1 : -1;
        goToSlide(currentIndex + direction, direction, true);
      } else {
        slideEl.style.transform = 'translateX(0)';
        slideEl.style.opacity = '1';
      }
      dragDeltaX = 0;
      startAutoRotate();
    };

    viewport.addEventListener('pointerup', finishDrag);
    viewport.addEventListener('pointercancel', finishDrag);

    renderSlide(0, 1, false);
    startAutoRotate();
  }

  // "... Tools" Expander Card in Product Family Grid
  const showAllToolsBtn = document.getElementById('fpc-show-all-tools');
  if (showAllToolsBtn) {
    showAllToolsBtn.addEventListener('click', () => {
      document
        .querySelectorAll<HTMLElement>('.fpc-family-card.is-hidden-extra')
        .forEach((card) => card.classList.remove('is-hidden-extra'));
      showAllToolsBtn.remove();
    });
  }

  // Live Processed Files Counter (persisted in localStorage, synced across tabs)
  const COUNTER_KEY = 'bentopdf_files_processed_count';
  const counterEl = document.getElementById('fpc-live-counter');

  const readCount = (): number => {
    try {
      const raw = window.localStorage.getItem(COUNTER_KEY);
      const parsed = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    } catch {
      return 0;
    }
  };

  const renderCount = (val: number) => {
    if (counterEl) {
      counterEl.textContent = String(val);
    }
  };

  const incrementProcessedCount = () => {
    const next = readCount() + 1;
    try {
      window.localStorage.setItem(COUNTER_KEY, String(next));
    } catch {
      // Ignore storage quota errors
    }
    renderCount(next);
  };

  renderCount(readCount());

  window.addEventListener('storage', (event) => {
    if (event.key === COUNTER_KEY) {
      renderCount(readCount());
    }
  });

  // Hook <a download href="blob:..."> clicks used by all BentoPDF tools
  const win = window as unknown as { __fpcCounterHooked?: boolean };
  if (!win.__fpcCounterHooked) {
    win.__fpcCounterHooked = true;
    const origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (
      this: HTMLAnchorElement,
      ...args: unknown[]
    ) {
      if (
        this.hasAttribute('download') &&
        (this.href.startsWith('blob:') || this.href.startsWith('data:'))
      ) {
        incrementProcessedCount();
      }
      return origAnchorClick.apply(this, args as []);
    };
  }

  // Transform "Related PDF Tools" -> "Related Tools" with homepage pastel icon cards
  const relatedHeading =
    document.querySelector<HTMLElement>('[data-i18n="relatedTools.title"]') ||
    Array.from(document.querySelectorAll<HTMLElement>('section h2')).find(
      (h) => h.textContent?.trim().toLowerCase() === 'related pdf tools'
    );

  if (relatedHeading) {
    relatedHeading.removeAttribute('data-i18n');
    relatedHeading.textContent = 'Related Tools';
    relatedHeading.classList.add('fpc-related-title');

    const relatedSection = relatedHeading.closest('section');
    const relatedGrid = relatedSection?.querySelector<HTMLElement>('.grid');
    if (relatedGrid) {
      relatedGrid.classList.add('fpc-related-grid');

      const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
      const parser = new DOMParser();

      const enhanceCard = (card: HTMLAnchorElement) => {
        if (card.classList.contains('fpc-related-card')) return;
        card.classList.add('fpc-related-card');
        const titleEl = card.querySelector('h3');
        const toolName = titleEl?.textContent?.trim() || '';
        const svgMarkup = ILOVEPDF_ICONS[toolName];

        const iconWrap = document.createElement('span');
        iconWrap.className = svgMarkup
          ? 'ilovepdf-icon-wrap fpc-related-icon'
          : 'fpc-related-fallback-icon';
        iconWrap.setAttribute('aria-hidden', 'true');

        const parsed = parser.parseFromString(
          svgMarkup || fallbackSvg,
          'image/svg+xml'
        );
        const svgNode = parsed.documentElement;
        if (svgNode && svgNode.nodeName.toLowerCase() === 'svg') {
          iconWrap.appendChild(document.importNode(svgNode, true));
        }

        card.insertBefore(iconWrap, card.firstChild);
      };

      const existingCards = Array.from(
        relatedGrid.querySelectorAll<HTMLAnchorElement>('a')
      );
      existingCards.forEach(enhanceCard);

      // Pad to 12 cards (2 rows of 6 columns) so Related Tools always shows 2 full rows
      let cardCount = existingCards.length;
      if (cardCount < 12) {
        const existingHrefs = new Set(
          existingCards.map((a) => a.getAttribute('href') || '')
        );
        const extras = [
          { href: 'edit-pdf-text.html', name: 'Edit PDF Text' },
          { href: 'protect-pdf.html', name: 'Protect PDF' },
          { href: 'unlock-pdf.html', name: 'Unlock PDF' },
          { href: 'merge-pdf.html', name: 'Merge PDF' },
          { href: 'split-pdf.html', name: 'Split PDF' },
          { href: 'compress-pdf.html', name: 'Compress PDF' },
          { href: 'jpg-to-pdf.html', name: 'JPG to PDF' },
          { href: 'pdf-to-jpg.html', name: 'PDF to JPG' },
          { href: 'pdf-to-word.html', name: 'PDF to Word' },
          { href: 'word-to-pdf.html', name: 'Word to PDF' },
          { href: 'rotate-pdf.html', name: 'Rotate PDF' },
          { href: 'sign-pdf.html', name: 'Sign PDF' },
          { href: 'crop-pdf.html', name: 'Crop PDF' },
          { href: 'ocr-pdf.html', name: 'OCR PDF' },
          { href: 'repair-pdf.html', name: 'Repair PDF' },
        ];
        const currentFile = window.location.pathname.split('/').pop() || '';
        for (const pick of extras) {
          if (cardCount >= 12) break;
          if (pick.href === currentFile || existingHrefs.has(pick.href))
            continue;
          existingHrefs.add(pick.href);
          const extraCard = document.createElement('a');
          extraCard.href = pick.href;
          const h3 = document.createElement('h3');
          h3.textContent = pick.name;
          extraCard.appendChild(h3);
          enhanceCard(extraCard);
          relatedGrid.appendChild(extraCard);
          cardCount++;
        }
      }
    }
  }
});
