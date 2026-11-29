// Load popover polyfill only when native Popover API is unavailable
if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
  import("https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js");
}

const header = document.querySelector(".site-header");
const headerInner = document.querySelector(".header-inner");
const siteMenu = document.getElementById("site-menu");

// Measure inline navigation fit and toggle .is-wide + popover attribute
if (header && headerInner && siteMenu) {
  let lastCollapsedWidth = 0;

  const updateNavLayout = (isResizeGrowth) => {
    const currentlyWide = header.classList.contains("is-wide");
    if (!currentlyWide && !isResizeGrowth && lastCollapsedWidth > 0) {
      return;
    }

    const wasOpen = !currentlyWide && siteMenu.matches(":popover-open, .\\:popover-open");
    header.classList.add("is-measuring");
    header.classList.add("is-wide");
    siteMenu.removeAttribute("popover");

    const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth;

    if (fitsInline) {
      lastCollapsedWidth = 0;
    } else {
      header.classList.remove("is-wide");
      siteMenu.setAttribute("popover", "auto");
      lastCollapsedWidth = header.getBoundingClientRect().width;
      if (wasOpen && typeof siteMenu.showPopover === "function") {
        siteMenu.showPopover();
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  };

  let prevHeaderWidth = header.getBoundingClientRect().width;
  let navRaf = 0;

  const scheduleNavUpdate = (isGrowth) => {
    if (navRaf) {
      cancelAnimationFrame(navRaf);
    }
    navRaf = requestAnimationFrame(() => {
      navRaf = 0;
      updateNavLayout(isGrowth);
    });
  };

  const ro = new ResizeObserver((entries) => {
    let shouldGrow = false;
    for (const entry of entries) {
      if (entry.target === header) {
        const nextWidth = entry.contentRect.width;
        const grew = nextWidth > prevHeaderWidth;
        prevHeaderWidth = nextWidth;
        if (grew || header.classList.contains("is-wide")) {
          shouldGrow = true;
        }
      } else {
        shouldGrow = true;
      }
    }
    scheduleNavUpdate(shouldGrow);
  });

  ro.observe(header);
  ro.observe(siteMenu);
  updateNavLayout(true);

  siteMenu.querySelectorAll("a[href^='#']").forEach((link) => {
    link.addEventListener("click", () => {
      if (siteMenu.hasAttribute("popover") && typeof siteMenu.hidePopover === "function") {
        try {
          siteMenu.hidePopover();
        } catch {
          // Ignore if already closed
        }
      }
    });
  });
}

// Header scrolled state and active section aria-current="page"
const sectionLinks = Array.from(document.querySelectorAll(".site-menu a[data-section]"));
const trackedSections = sectionLinks
  .map((link) => document.getElementById(link.dataset.section))
  .filter(Boolean);

const syncScrollState = () => {
  if (header) {
    header.classList.toggle("is-scrolled", window.scrollY > 12);
  }

  let activeId = "";
  const probeY = window.scrollY + 140;
  for (const section of trackedSections) {
    if (section.offsetTop <= probeY) {
      activeId = section.id;
    }
  }

  for (const link of sectionLinks) {
    if (link.dataset.section === activeId) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
};

window.addEventListener("scroll", syncScrollState, { passive: true });
syncScrollState();

// Progressive fallback for browsers without CSS scroll-driven view() timeline
if (
  !CSS.supports("(animation-timeline: view()) and (animation-range: entry)") &&
  window.matchMedia("(prefers-reduced-motion: no-preference)").matches
) {
  const reveals = Array.from(document.querySelectorAll(".reveal"));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.remove("is-waiting");
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12 }
  );

  for (const el of reveals) {
    const rect = el.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.92) {
      el.classList.add("is-waiting");
      observer.observe(el);
    }
  }
}

// Project category segmented filter
const filterInputs = Array.from(document.querySelectorAll('input[name="project-filter"]'));
const categoryBlocks = Array.from(document.querySelectorAll("#projetos [data-category]"));
const filterStatus = document.getElementById("filter-status");

const categoryLabels = {
  all: "Exibindo todos os projetos.",
  engineering: "Exibindo projetos de engenharia e aplicativos.",
  commercial: "Exibindo projetos de sites comerciais."
};

for (const input of filterInputs) {
  input.addEventListener("change", () => {
    const selected = input.value;
    for (const block of categoryBlocks) {
      const match = selected === "all" || block.dataset.category === selected;
      block.hidden = !match;
    }
    if (filterStatus) {
      filterStatus.textContent = categoryLabels[selected] || "";
    }
  });
}

// Accessible WhatsApp contact form validation and submission
const contactForm = document.getElementById("contact-form");
const nomeInput = document.getElementById("nome");
const mensagemInput = document.getElementById("mensagem");
const nomeError = document.getElementById("nome-erro");
const mensagemError = document.getElementById("mensagem-erro");
const formStatus = document.getElementById("form-status");

if (contactForm && nomeInput && mensagemInput && nomeError && mensagemError) {
  const validateField = (input, errorEl, emptyMsg) => {
    const value = input.value.trim();
    if (!value) {
      input.setAttribute("aria-invalid", "true");
      errorEl.textContent = emptyMsg;
      return false;
    }
    input.removeAttribute("aria-invalid");
    errorEl.textContent = "";
    return true;
  };

  const editedFields = new Set();

  for (const [input, errorEl, emptyMsg] of [
    [nomeInput, nomeError, "Informe seu nome para continuar."],
    [mensagemInput, mensagemError, "Escreva uma mensagem antes de enviar."]
  ]) {
    input.addEventListener("input", () => {
      editedFields.add(input);
      if (input.getAttribute("aria-invalid") === "true" && input.value.trim()) {
        input.removeAttribute("aria-invalid");
        errorEl.textContent = "";
      }
    });

    input.addEventListener("blur", () => {
      if (editedFields.has(input)) {
        validateField(input, errorEl, emptyMsg);
      }
    });
  }

  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const nomeOk = validateField(nomeInput, nomeError, "Informe seu nome para continuar.");
    const msgOk = validateField(mensagemInput, mensagemError, "Escreva uma mensagem antes de enviar.");

    if (!nomeOk || !msgOk) {
      if (!nomeOk) {
        nomeInput.focus();
      } else {
        mensagemInput.focus();
      }
      if (formStatus) {
        formStatus.textContent = "Revise os campos obrigatórios destacados.";
      }
      return;
    }

    const selectedTopic = contactForm.querySelector('input[name="projeto"]:checked');
    const topicPrefix = selectedTopic ? `sobre ${selectedTopic.value}: ` : "";
    const text = `Olá, me chamo ${nomeInput.value.trim()}. Contato pelo portfólio ${topicPrefix}${mensagemInput.value.trim()}`;
    const url = `https://wa.me/5511954805011?text=${encodeURIComponent(text)}`;

    if (formStatus) {
      formStatus.textContent = "Abrindo conversa no WhatsApp em uma nova aba.";
    }

    window.open(url, "_blank", "noopener,noreferrer");
  });
}
