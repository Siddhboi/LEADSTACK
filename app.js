/*
  LeadFlow Pro CRM - Main JavaScript Client
  Communicates with the Python Flask REST API backend.
  Manages UI rendering, routing, search/filters queries, popups, and AI scanning.
*/

// CRM State Object
let state = {
  leads: [],
  exhibitions: [],
  agents: [],
  currentLeadDetailId: null,
  activeView: 'exhibitions-view',
  leadsFilterRecent: false,
  leadsPagination: {
    currentPage: 1,
    perPage: 4
  }
};

// Initialize App
document.addEventListener("DOMContentLoaded", async () => {
  await fetchInitialData();
  await fetchProfileSettings();
  initRouter();
  initTheme();
  initFilters();
  initFormControls();
  initDetailViewActions();
  initCardScanUploader();
  initExhibitionModal();
  initNotificationsSystem();
  initCardZoomLightbox();
  initBulkActionsBar();
  
  // Initial renders
  await renderAll();
  await checkUnreadNotificationsCount();
  lucide.createIcons();
});

// Fetch base data on startup
async function fetchInitialData() {
  try {
    const [exhRes, agRes] = await Promise.all([
      fetch('/api/exhibitions'),
      fetch('/api/agents')
    ]);
    if (exhRes.ok) state.exhibitions = await exhRes.json();
    if (agRes.ok) state.agents = await agRes.json();
    
    populateExhibitionDropdowns();
  } catch (err) {
    console.error("Connection error loading startup data:", err);
    showToast("Failed to connect to backend server.", "alert-circle");
  }
}

// Fetch user profile settings
async function fetchProfileSettings() {
  try {
    const res = await fetch('/api/settings/profile');
    if (res.ok) {
      const settings = await res.json();
      
      // Update form fields
      if (document.getElementById("settings-username")) {
        document.getElementById("settings-username").value = settings.displayName || "Johan Admin";
      }
      if (document.getElementById("settings-email")) {
        document.getElementById("settings-email").value = settings.email || "j.admin@leadflowpro.com";
      }
      if (document.getElementById("settings-role")) {
        document.getElementById("settings-role").value = settings.role || "Global Manager";
      }
      
      // Update header top bar
      document.querySelector(".user-name").textContent = settings.displayName || "Johan Admin";
      
      // Update toggle states
      if (document.getElementById("settings-autosave")) {
        document.getElementById("settings-autosave").checked = settings.autoSave === 'true';
      }
      if (document.getElementById("settings-threshold")) {
        document.getElementById("settings-threshold").checked = settings.confidenceThreshold === 'true';
      }
      if (document.getElementById("settings-enrichment")) {
        document.getElementById("settings-enrichment").checked = settings.contactEnrichment === 'true';
      }
    }
  } catch (err) {
    console.error("Error loading profile settings:", err);
  }
}

// Populate exhibition filters dropdowns
function populateExhibitionDropdowns() {
  const exhSelect = document.getElementById("filter-exhibition");
  const newLeadExhSelect = document.getElementById("new-leadsource");
  const detailExhSelect = document.getElementById("detail-leadsource");

  if (exhSelect) {
    exhSelect.innerHTML = '<option value="all">All Exhibitions</option>';
    state.exhibitions.forEach(exh => {
      const option = document.createElement("option");
      option.value = exh.name;
      option.textContent = exh.name;
      exhSelect.appendChild(option);
    });
  }

  [newLeadExhSelect, detailExhSelect].forEach(select => {
    if (select) {
      select.innerHTML = '';
      state.exhibitions.forEach(exh => {
        const option = document.createElement("option");
        option.value = exh.name;
        option.textContent = exh.name;
        select.appendChild(option);
      });
      const fallback = document.createElement("option");
      fallback.value = "Direct Entry";
      fallback.textContent = "Direct Entry";
      select.appendChild(fallback);
    }
  });
}

// Master Render Function
async function renderAll() {
  await Promise.all([
    renderExhibitions(),
    renderLeadsTable(),
    renderTopAgents(),
    renderMetrics()
  ]);

  if (state.leads.length > 0 && !state.currentLeadDetailId) {
    state.currentLeadDetailId = state.leads[0].id;
  }
  
  if (state.currentLeadDetailId) {
    await renderLeadDetails(state.currentLeadDetailId);
  }
}

// Render Exhibitions List
async function renderExhibitions() {
  const tbody = document.getElementById("exhibitions-table-body");
  if (!tbody) return;

  try {
    const res = await fetch('/api/exhibitions');
    if (!res.ok) throw new Error("Failed to load exhibitions");
    state.exhibitions = await res.json();
    
    tbody.innerHTML = "";

    state.exhibitions.forEach(exh => {
      let dotsHtml = "";
      for (let i = 1; i <= 5; i++) {
        dotsHtml += `<span class="dot ${i <= exh.quality ? 'filled' : ''}"></span>`;
      }

      const row = document.createElement("tr");
      row.innerHTML = `
        <td>
          <div class="lead-cell-name">
            <div class="lead-avatar-placeholder">
              <i data-lucide="building" class="btn-icon-sm"></i>
            </div>
            <div>
              <span class="lead-name-txt">${exh.name}</span>
              <span class="lead-email-txt">${exh.location}</span>
            </div>
          </div>
        </td>
        <td>${exh.date_range}</td>
        <td class="font-semibold">${exh.total_leads.toLocaleString()} Leads</td>
        <td>
          <div class="quality-dots">
            ${dotsHtml}
          </div>
        </td>
        <td>
          <span class="badge badge-${exh.status.toLowerCase()}">${exh.status}</span>
        </td>
        <td class="text-right">
          <button class="icon-btn-sm" style="display:inline-flex;" id="btn-exh-act-${exh.id}"><i data-lucide="more-vertical"></i></button>
        </td>
      `;
      
      const actBtn = row.querySelector(`#btn-exh-act-${exh.id}`);
      if (actBtn) {
        actBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          showToast(`Action menu for ${exh.name} opened.`, "sliders-horizontal");
        });
      }

      row.addEventListener("click", () => {
        const exhFilter = document.getElementById("filter-exhibition");
        if (exhFilter) {
          exhFilter.value = exh.name;
          state.leadsFilterRecent = false;
          document.getElementById("topnav-recent").classList.remove("active");
          state.leadsPagination.currentPage = 1;
          document.getElementById("nav-dashboard").click();
        }
      });

      tbody.appendChild(row);
    });
  } catch (err) {
    console.error(err);
  }
}

// Render Leads Table dynamically using SQLite API queries
async function renderLeadsTable() {
  const tbody = document.getElementById("leads-table-body");
  const pageNumbersContainer = document.getElementById("leads-page-numbers");
  const prevBtn = document.getElementById("leads-prev-page");
  const nextBtn = document.getElementById("leads-next-page");
  const pageSummary = document.getElementById("leads-page-summary");

  if (!tbody) return;

  try {
    const exhFilter = document.getElementById("filter-exhibition") ? document.getElementById("filter-exhibition").value : "all";
    const statusFilter = document.getElementById("filter-status") ? document.getElementById("filter-status").value : "all";
    const searchVal = document.getElementById("lead-search-input") ? document.getElementById("lead-search-input").value.trim() : "";

    const limit = state.leadsPagination.perPage;
    const offset = (state.leadsPagination.currentPage - 1) * limit;

    let url = `/api/leads?limit=${limit}&offset=${offset}`;
    if (exhFilter !== 'all') url += `&exhibition=${encodeURIComponent(exhFilter)}`;
    if (statusFilter !== 'all') url += `&status=${encodeURIComponent(statusFilter)}`;
    if (searchVal) url += `&search=${encodeURIComponent(searchVal)}`;
    if (state.leadsFilterRecent) url += `&recent=true`;

    const res = await fetch(url);
    if (!res.ok) throw new Error("Failed to load leads list from database");
    
    const data = await res.json();
    state.leads = data.leads;
    const totalLeads = data.totalCount;

    updateMetricsDOM(data.stats);

    tbody.innerHTML = "";

    if (state.leads.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 32px; color: var(--text-muted);">
            <i data-lucide="users" style="width: 32px; height: 32px; margin-bottom: 8px; opacity: 0.5;"></i>
            <p>No lead records found matching current criteria.</p>
          </td>
        </tr>
      `;
    } else {
      state.leads.forEach(lead => {
        const agent = state.agents.find(a => a.id === lead.assigned_agent_id) || state.agents[0];
        const initials = lead.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();

        const row = document.createElement("tr");
        row.innerHTML = `
          <td style="width: 48px;">
            <label class="checkbox-container">
              <input type="checkbox" class="lead-row-checkbox" value="${lead.id}">
              <span class="checkmark"></span>
            </label>
          </td>
          <td>
            <div class="lead-cell-name">
              <div class="lead-avatar-placeholder">${initials}</div>
              <div>
                <span class="lead-name-txt">${lead.name}</span>
                <span class="lead-email-txt">${lead.email}</span>
              </div>
            </div>
          </td>
          <td>${lead.company}</td>
          <td>${lead.source_exhibition || "Direct Entry"}</td>
          <td>
            <span class="badge badge-${lead.status.toLowerCase()}">${lead.status}</span>
          </td>
          <td>
            <div class="lead-cell-agent">
              <img src="${agent.avatar}" alt="${agent.name}" class="agent-avatar-sm">
              <span class="agent-name-sm">${agent.name}</span>
            </div>
          </td>
          <td class="text-muted">${lead.last_activity}</td>
          <td class="text-right">
            <button class="icon-btn-sm" style="display:inline-flex;" id="btn-edit-${lead.id}"><i data-lucide="more-vertical"></i></button>
          </td>
        `;

        // Checkbox click bypass
        const checkbox = row.querySelector(".lead-row-checkbox");
        if (checkbox) {
          checkbox.addEventListener("click", e => {
            e.stopPropagation();
            updateBulkActionsVisibility();
          });
        }

        // Edit button click
        const editBtn = row.querySelector(`#btn-edit-${lead.id}`);
        if (editBtn) {
          editBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            await renderLeadDetails(lead.id);
            document.getElementById("nav-card-records").click();
          });
        }

        row.addEventListener("click", async () => {
          await renderLeadDetails(lead.id);
          document.getElementById("nav-card-records").click();
        });

        tbody.appendChild(row);
      });
    }

    // Reset select-all state
    const selectAllCheckbox = document.getElementById("select-all-leads");
    if (selectAllCheckbox) selectAllCheckbox.checked = false;
    updateBulkActionsVisibility();

    // Pagination Controls
    const totalPages = Math.max(1, Math.ceil(totalLeads / limit));
    if (state.leadsPagination.currentPage > totalPages) {
      state.leadsPagination.currentPage = totalPages;
    }

    if (pageSummary) {
      const startIdx = totalLeads === 0 ? 0 : offset + 1;
      const endIdx = Math.min(offset + limit, totalLeads);
      pageSummary.textContent = `Showing ${startIdx} to ${endIdx} of ${totalLeads} leads`;
    }

    if (pageNumbersContainer) {
      pageNumbersContainer.innerHTML = "";
      for (let i = 1; i <= totalPages; i++) {
        const pageBtn = document.createElement("button");
        pageBtn.className = `btn btn-page ${i === state.leadsPagination.currentPage ? 'active' : ''}`;
        pageBtn.textContent = i;
        pageBtn.addEventListener("click", () => {
          state.leadsPagination.currentPage = i;
          renderLeadsTable();
        });
        pageNumbersContainer.appendChild(pageBtn);
      }
    }

    if (prevBtn) {
      prevBtn.disabled = state.leadsPagination.currentPage === 1;
      prevBtn.onclick = () => {
        if (state.leadsPagination.currentPage > 1) {
          state.leadsPagination.currentPage--;
          renderLeadsTable();
        }
      };
    }

    if (nextBtn) {
      nextBtn.disabled = state.leadsPagination.currentPage === totalPages;
      nextBtn.onclick = () => {
        if (state.leadsPagination.currentPage < totalPages) {
          state.leadsPagination.currentPage++;
          renderLeadsTable();
        }
      };
    }

    lucide.createIcons();
  } catch (err) {
    console.error(err);
  }
}

// Render Top Performing Agents
async function renderTopAgents() {
  const container = document.getElementById("top-agents-list");
  if (!container) return;

  try {
    const res = await fetch('/api/agents');
    if (!res.ok) throw new Error("Failed to load agents list");
    state.agents = await res.json();

    container.innerHTML = "";
    const sortedAgents = [...state.agents].sort((a, b) => b.leads - a.leads).slice(0, 3);

    sortedAgents.forEach(agent => {
      const div = document.createElement("div");
      div.className = "agent-item";
      div.innerHTML = `
        <div class="agent-profile">
          <img src="${agent.avatar}" alt="${agent.name}" class="agent-avatar">
          <div class="agent-details">
            <span class="agent-name">${agent.name}</span>
            <span class="agent-role-text">${agent.role}</span>
          </div>
        </div>
        <div class="agent-stat">
          <span class="agent-leads-count">${agent.leads}</span>
          <span class="agent-leads-label">LEADS</span>
        </div>
      `;
      container.appendChild(div);
    });
  } catch (err) {
    console.error(err);
  }
}

// Render Metrics
async function renderMetrics() {
  try {
    const res = await fetch('/api/leads?limit=0');
    if (!res.ok) throw new Error("Failed to load metrics");
    const data = await res.json();
    updateMetricsDOM(data.stats);
  } catch (err) {
    console.error(err);
  }
}

// Update DOM Counts
function updateMetricsDOM(stats) {
  if (!stats) return;

  const ldTotal = document.getElementById("ld-metric-total");
  const ldActive = document.getElementById("ld-metric-active");
  const ldQualified = document.getElementById("ld-metric-qualified");
  const ldPending = document.getElementById("ld-metric-pending");

  if (ldTotal) ldTotal.textContent = stats.totalLeads + 243;
  if (ldActive) ldActive.textContent = stats.activeLeads + 86;
  if (ldQualified) ldQualified.textContent = stats.qualifiedLeads + 32;
  if (ldPending) ldPending.textContent = stats.pendingLeads + 8;

  const exhLeads = document.getElementById("exh-metric-leads");
  const exhScans = document.getElementById("exh-metric-scans");
  const exhConv = document.getElementById("exh-metric-conv");
  const exhPending = document.getElementById("exh-metric-pending");

  if (exhLeads) exhLeads.textContent = (stats.totalLeads + 2478).toLocaleString();
  if (exhScans) exhScans.textContent = (stats.activeLeads + 890).toLocaleString();
  if (exhConv) {
    const rate = ((stats.qualifiedLeads + 32) / (stats.totalLeads + 2478) * 100).toFixed(1);
    exhConv.textContent = rate + "%";
  }
  if (exhPending) exhPending.textContent = stats.pendingLeads + 38;
}

// Render Lead Details
async function renderLeadDetails(leadId) {
  try {
    const res = await fetch(`/api/leads/${leadId}`);
    if (!res.ok) throw new Error("Failed to load lead details");
    
    const data = await res.json();
    const lead = data.lead;
    const notes = data.notes;
    
    state.currentLeadDetailId = leadId;

    const statusBadge = document.getElementById("detail-status-badge");
    const updatedTime = document.getElementById("detail-updated-time");
    
    if (statusBadge) {
      statusBadge.textContent = lead.status;
      statusBadge.className = `badge badge-${lead.status.toLowerCase()} font-bold`;
    }
    if (updatedTime) updatedTime.textContent = `Last updated ${lead.last_activity}`;

    const cardImg = document.getElementById("detail-card-img");
    if (cardImg) {
      cardImg.src = lead.scanned_card_path || "assets/business_card_mock.svg";
      cardImg.style.opacity = lead.scanned_card_path ? "1" : "0.5";
    }

    const acqSource = document.getElementById("detail-acq-source");
    if (acqSource) acqSource.textContent = lead.source_exhibition || "Direct Entry";
    
    const engagementBar = document.getElementById("detail-engagement-bar");
    const engagementLabel = document.getElementById("detail-engagement-score");
    if (engagementBar) engagementBar.style.width = `${lead.engagement_score}%`;
    if (engagementLabel) engagementLabel.textContent = `${lead.engagement_score}%`;

    const agentWrapper = document.getElementById("detail-assigned-agent-wrapper");
    if (agentWrapper) {
      const agent = state.agents.find(a => a.id === lead.assigned_agent_id) || state.agents[0];
      agentWrapper.innerHTML = `
        <img src="${agent.avatar}" alt="${agent.name}" class="agent-avatar-sm">
        <span class="agent-name-sm">${agent.name}</span>
      `;
    }

    // Set input form values
    document.getElementById("detail-fullname").value = lead.name;
    document.getElementById("detail-company").value = lead.company;
    document.getElementById("detail-jobtitle").value = lead.job_title;
    document.getElementById("detail-email").value = lead.email;
    document.getElementById("detail-phone").value = lead.phone || "";
    document.getElementById("detail-region").value = lead.region || "North America";
    document.getElementById("detail-leadsource").value = lead.source_exhibition || "Direct Entry";
    document.getElementById("detail-budget").value = lead.lead_budget || "";
    document.getElementById("detail-priority").value = lead.priority || "MEDIUM";
    document.getElementById("detail-socials").value = lead.social_links || "";

    // Notes timeline rendering
    const timeline = document.getElementById("detail-notes-timeline");
    timeline.innerHTML = "";

    if (notes.length === 0) {
      timeline.innerHTML = `<p class="text-muted text-xs">No notes recorded for this prospect.</p>`;
    } else {
      notes.forEach(note => {
        const item = document.createElement("div");
        item.className = "timeline-item";
        item.innerHTML = `
          <span class="timeline-badge"></span>
          <div class="timeline-header">
            <span class="timeline-title">${note.title}</span>
            <span class="timeline-time">${note.date}</span>
          </div>
          <div class="timeline-body">${note.body}</div>
        `;
        timeline.appendChild(item);
      });
    }

    lucide.createIcons();
  } catch (err) {
    console.error("Error loading lead detail card:", err);
  }
}

// Router routing triggers
function initRouter() {
  const navItems = document.querySelectorAll(".nav-menu .nav-item");
  const views = document.querySelectorAll(".content-view");
  const breadcrumbLeadsLink = document.getElementById("breadcrumb-leads-link");
  const detailBackBtn = document.getElementById("detail-back-btn");

  const switchView = async (targetViewId) => {
    state.activeView = targetViewId;
    
    views.forEach(view => {
      if (view.id === targetViewId) {
        view.classList.remove("hidden");
        view.classList.add("active");
      } else {
        view.classList.add("hidden");
        view.classList.remove("active");
      }
    });

    navItems.forEach(item => {
      const target = item.getAttribute("data-target");
      if (target === targetViewId || 
         (targetViewId === 'add-lead-view' && target === 'nav-dashboard') ||
         (targetViewId === 'detail-view' && target === 'nav-card-records')) {
        item.classList.add("active");
      } else {
        item.classList.remove("active");
      }
    });

    if (targetViewId === 'dashboard-view') {
      await renderLeadsTable();
      await renderMetrics();
    } else if (targetViewId === 'exhibitions-view') {
      await renderExhibitions();
      await renderMetrics();
    } else if (targetViewId === 'detail-view' && state.currentLeadDetailId) {
      await renderLeadDetails(state.currentLeadDetailId);
    }
    
    lucide.createIcons();
  };

  navItems.forEach(item => {
    item.addEventListener("click", async (e) => {
      e.preventDefault();
      const target = item.getAttribute("data-target");
      if (target === 'detail-view') {
        if (!state.currentLeadDetailId && state.leads.length > 0) {
          state.currentLeadDetailId = state.leads[0].id;
        }
        if (!state.currentLeadDetailId) {
          showToast("No lead records available to view.", "info");
          return;
        }
      }
      
      // Reset top nav links highlights
      document.querySelectorAll(".top-nav-link").forEach(l => l.classList.remove("active"));
      state.leadsFilterRecent = false;

      await switchView(target);
    });
  });

  const navigateToAddLead = () => {
    resetAddLeadForm();
    switchView("add-lead-view");
  };

  const addLeadBtn = document.getElementById("sidebar-add-lead-btn");
  const floatingAddLeadBtn = document.getElementById("floating-add-lead-btn");
  const leadsNewLeadBtn = document.getElementById("leads-new-lead-btn");

  if (addLeadBtn) addLeadBtn.addEventListener("click", navigateToAddLead);
  if (floatingAddLeadBtn) floatingAddLeadBtn.addEventListener("click", navigateToAddLead);
  if (leadsNewLeadBtn) leadsNewLeadBtn.addEventListener("click", navigateToAddLead);

  if (breadcrumbLeadsLink) {
    breadcrumbLeadsLink.addEventListener("click", (e) => {
      e.preventDefault();
      switchView("dashboard-view");
    });
  }

  if (detailBackBtn) {
    detailBackBtn.addEventListener("click", () => {
      switchView("dashboard-view");
    });
  }
}

// Light & Dark theme controllers
function initTheme() {
  const themeCheckbox = document.getElementById("theme-checkbox");
  const savedTheme = localStorage.getItem("leadflow_theme") || "light";

  if (savedTheme === "dark") {
    document.body.classList.add("dark-theme");
    document.body.classList.remove("light-theme");
    if (themeCheckbox) themeCheckbox.checked = true;
  } else {
    document.body.classList.add("light-theme");
    document.body.classList.remove("dark-theme");
    if (themeCheckbox) themeCheckbox.checked = false;
  }

  if (themeCheckbox) {
    themeCheckbox.addEventListener("change", () => {
      if (themeCheckbox.checked) {
        document.body.classList.add("dark-theme");
        document.body.classList.remove("light-theme");
        localStorage.setItem("leadflow_theme", "dark");
        showToast("Switched to Dark Mode", "moon");
      } else {
        document.body.classList.add("light-theme");
        document.body.classList.remove("dark-theme");
        localStorage.setItem("leadflow_theme", "light");
        showToast("Switched to Light Mode", "sun");
      }
      lucide.createIcons();
    });
  }
}

// Filters inputs change logic
function initFilters() {
  const exhSelect = document.getElementById("filter-exhibition");
  const statusSelect = document.getElementById("filter-status");
  const searchInput = document.getElementById("lead-search-input");
  const globalSearchInput = document.getElementById("global-search-input");
  const selectAllCheckbox = document.getElementById("select-all-leads");

  if (exhSelect) {
    exhSelect.addEventListener("change", () => {
      state.leadsFilterRecent = false;
      document.getElementById("topnav-recent").classList.remove("active");
      state.leadsPagination.currentPage = 1;
      renderLeadsTable();
    });
  }
  if (statusSelect) {
    statusSelect.addEventListener("change", () => {
      state.leadsFilterRecent = false;
      document.getElementById("topnav-recent").classList.remove("active");
      state.leadsPagination.currentPage = 1;
      renderLeadsTable();
    });
  }
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      state.leadsPagination.currentPage = 1;
      renderLeadsTable();
    });
  }

  if (globalSearchInput) {
    globalSearchInput.addEventListener("input", (e) => {
      const val = e.target.value.toLowerCase();
      if (state.activeView !== 'dashboard-view') {
        document.getElementById("nav-dashboard").click();
      }
      if (searchInput) {
        searchInput.value = val;
        renderLeadsTable();
      }
    });
  }

  if (selectAllCheckbox) {
    selectAllCheckbox.addEventListener("change", (e) => {
      const checkboxes = document.querySelectorAll(".lead-row-checkbox");
      checkboxes.forEach(cb => cb.checked = e.target.checked);
      updateBulkActionsVisibility();
    });
  }
}

// Forms segmented control values
function initFormControls() {
  const segments = document.querySelectorAll("#new-priority-segment .segment-btn");
  segments.forEach(btn => {
    btn.addEventListener("click", () => {
      segments.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });
}

// Reset Add Lead Form fields
function resetAddLeadForm() {
  const form = document.getElementById("new-lead-form");
  if (form) form.reset();

  const dropzonePreview = document.getElementById("dropzone-preview-container");
  const dropzoneContent = document.querySelector(".dropzone-content");
  if (dropzonePreview) dropzonePreview.classList.add("hidden");
  if (dropzoneContent) dropzoneContent.classList.remove("hidden");

  const ocrIndicator = document.getElementById("ocr-indicator");
  const ocrStatusText = document.getElementById("ocr-status-text");
  const ocrConfidence = document.getElementById("ocr-confidence");
  if (ocrIndicator) ocrIndicator.className = "status-indicator color-info";
  if (ocrStatusText) ocrStatusText.textContent = "Ready to Scan";
  if (ocrConfidence) ocrConfidence.textContent = "- %";

  const segments = document.querySelectorAll("#new-priority-segment .segment-btn");
  segments.forEach(b => {
    if (b.getAttribute("data-value") === "MEDIUM") b.classList.add("active");
    else b.classList.remove("active");
  });
}

// Drag & drop or click card scan mockup
function initCardScanUploader() {
  const dropzone = document.getElementById("card-upload-dropzone");
  const fileInput = document.getElementById("card-file-input");
  const ocrSimBtn = document.getElementById("btn-simulate-ocr");
  const removePreviewBtn = document.getElementById("btn-remove-preview");
  const dropzonePreview = document.getElementById("dropzone-preview-container");
  const previewImg = document.getElementById("dropzone-preview-img");
  const dropzoneContent = document.querySelector(".dropzone-content");

  if (!dropzone) return;

  dropzone.addEventListener("click", () => fileInput.click());

  fileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        previewImg.src = event.target.result;
        dropzonePreview.classList.remove("hidden");
        dropzoneContent.classList.add("hidden");
        triggerSimulatedOCR();
      };
      reader.readAsDataURL(file);
    }
  });

  if (removePreviewBtn) {
    removePreviewBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      fileInput.value = "";
      dropzonePreview.classList.add("hidden");
      dropzoneContent.classList.remove("hidden");
      
      document.getElementById("ocr-indicator").className = "status-indicator color-info";
      document.getElementById("ocr-status-text").textContent = "Ready to Scan";
      document.getElementById("ocr-confidence").textContent = "- %";
    });
  }

  if (ocrSimBtn) {
    ocrSimBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      previewImg.src = "assets/business_card_mock.svg";
      dropzonePreview.classList.remove("hidden");
      dropzoneContent.classList.add("hidden");
      triggerSimulatedOCR();
    });
  }

  function triggerSimulatedOCR() {
    const ocrIndicator = document.getElementById("ocr-indicator");
    const ocrStatusText = document.getElementById("ocr-status-text");
    const ocrConfidence = document.getElementById("ocr-confidence");

    if (ocrIndicator) ocrIndicator.className = "status-indicator color-warning";
    if (ocrStatusText) ocrStatusText.textContent = "Extracting contact details...";
    if (ocrConfidence) ocrConfidence.textContent = "Processing...";

    showToast("Stitch AI OCR initializing database scanner...", "cpu");

    setTimeout(() => {
      if (ocrIndicator) ocrIndicator.className = "status-indicator color-success";
      if (ocrStatusText) ocrStatusText.textContent = "Extraction Success";
      if (ocrConfidence) ocrConfidence.textContent = "98%";

      document.getElementById("new-fullname").value = "Jonathan Ive";
      document.getElementById("new-company").value = "Apple Inc.";
      document.getElementById("new-department").value = "Industrial Design";
      document.getElementById("new-jobtitle").value = "VP of Design";
      document.getElementById("new-phone").value = "+1 (408) 996-1010";
      document.getElementById("new-email").value = "j.ive@apple.com";
      
      // Select first exhibition in dropdown or fall back
      const leadSourceSelect = document.getElementById("new-leadsource");
      if (leadSourceSelect && leadSourceSelect.options.length > 0) {
        leadSourceSelect.selectedIndex = 0;
      }
      
      document.getElementById("new-followup-date").value = "2026-06-20";
      document.getElementById("new-tags").value = "High-intent, Premium, Hardware";
      document.getElementById("new-notes").value = "Expressed strong interest in titanium surface treatment and local DB integrations. Wants catalogs and quotes immediately.";

      const segments = document.querySelectorAll("#new-priority-segment .segment-btn");
      segments.forEach(b => {
        if (b.getAttribute("data-value") === "HIGH") b.classList.add("active");
        else b.classList.remove("active");
      });

      showToast("Stitch AI: OCR Details extracted!", "check-circle");
    }, 2000);
  }

  // Add Lead Save Trigger POST
  const discardBtn = document.getElementById("btn-add-lead-discard");
  const saveBtn = document.getElementById("btn-add-lead-save");

  if (discardBtn) {
    discardBtn.addEventListener("click", () => {
      resetAddLeadForm();
      document.getElementById("nav-dashboard").click();
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener("click", async () => {
      const name = document.getElementById("new-fullname").value.trim();
      const company = document.getElementById("new-company").value.trim();
      const email = document.getElementById("new-email").value.trim();

      if (!name || !company || !email) {
        showToast("Please fill in required fields (Name, Company, Email).", "alert-circle");
        return;
      }

      const dept = document.getElementById("new-department").value.trim();
      const title = document.getElementById("new-jobtitle").value.trim();
      const phone = document.getElementById("new-phone").value.trim();
      const sourceExh = document.getElementById("new-leadsource").value;
      const priority = document.querySelector("#new-priority-segment .segment-btn.active").getAttribute("data-value");
      const tagsStr = document.getElementById("new-tags").value;
      const notesBody = document.getElementById("new-notes").value.trim();

      const newId = "ld-" + Date.now();
      const tags = tagsStr ? tagsStr.split(",").map(t => t.trim()).filter(Boolean) : [];
      
      const randomAgent = state.agents[Math.floor(Math.random() * state.agents.length)] || { id: "ag-1" };

      const newLead = {
        id: newId,
        name,
        email,
        company,
        jobTitle: title || "Representative",
        phone: phone || "",
        sourceExhibition: sourceExh,
        status: "NEW",
        assignedAgentId: randomAgent.id,
        lastActivity: "Just now",
        engagementScore: Math.floor(Math.random() * 40) + 50,
        region: "North America",
        leadSource: sourceExh,
        leadBudget: "$50,000 - $100,000",
        priority,
        socialLinks: "",
        tags: tags,
        initialNote: notesBody || null,
        scannedCardPath: previewImg.src && !dropzonePreview.classList.contains("hidden") ? "assets/business_card_mock.svg" : null
      };

      try {
        const response = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newLead)
        });

        if (response.ok) {
          showToast(`Lead for ${name} saved to SQL database!`, "check-circle");
          resetAddLeadForm();
          
          await fetchInitialData();
          await checkUnreadNotificationsCount();
          
          state.leadsPagination.currentPage = 1;
          document.getElementById("nav-dashboard").click();
        } else {
          showToast("Error saving lead record to database.", "alert-circle");
        }
      } catch (err) {
        console.error(err);
        showToast("Network error saving lead.", "alert-circle");
      }
    });
  }
}

// Detail page action triggers (PUT / DELETE / POST note)
function initDetailViewActions() {
  const saveBtn = document.getElementById("detail-save-btn");
  const deleteBtn = document.getElementById("detail-delete-btn");
  const addNoteBtn = document.getElementById("btn-add-note");
  const saveNoteBtn = document.getElementById("btn-save-note");
  const cancelNoteBtn = document.getElementById("btn-cancel-note");
  const inlineNoteContainer = document.getElementById("add-note-inline-container");
  const newNoteText = document.getElementById("new-note-text");

  // Save Edits (PUT)
  if (saveBtn) {
    saveBtn.addEventListener("click", async () => {
      if (!state.currentLeadDetailId) return;

      const updatedLead = {
        name: document.getElementById("detail-fullname").value.trim(),
        company: document.getElementById("detail-company").value.trim(),
        jobTitle: document.getElementById("detail-jobtitle").value.trim(),
        email: document.getElementById("detail-email").value.trim(),
        phone: document.getElementById("detail-phone").value.trim(),
        region: document.getElementById("detail-region").value,
        sourceExhibition: document.getElementById("detail-leadsource").value, // Matches schema key source_exhibition
        leadBudget: document.getElementById("detail-budget").value.trim(),
        priority: document.getElementById("detail-priority").value,
        socialLinks: document.getElementById("detail-socials").value.trim()
      };

      try {
        const response = await fetch(`/api/leads/${state.currentLeadDetailId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedLead)
        });

        if (response.ok) {
          showToast("Lead updated successfully in database.", "check-circle");
          await renderLeadDetails(state.currentLeadDetailId);
        } else {
          showToast("Failed to update lead record.", "alert-circle");
        }
      } catch (err) {
        console.error(err);
        showToast("Error updating lead.", "alert-circle");
      }
    });
  }

  // Delete Lead (DELETE)
  if (deleteBtn) {
    deleteBtn.addEventListener("click", async () => {
      if (!state.currentLeadDetailId) return;

      const leadName = document.getElementById("detail-fullname").value;
      if (confirm(`Are you sure you want to delete lead record for ${leadName}? This will also delete all interaction notes.`)) {
        try {
          const response = await fetch(`/api/leads/${state.currentLeadDetailId}`, {
            method: 'DELETE'
          });

          if (response.ok) {
            showToast(`Lead record for ${leadName} deleted.`, "trash");
            state.currentLeadDetailId = null;
            
            await fetchInitialData();
            document.getElementById("nav-dashboard").click();
          } else {
            showToast("Failed to delete lead from database.", "alert-circle");
          }
        } catch (err) {
          console.error(err);
          showToast("Error deleting lead.", "alert-circle");
        }
      }
    });
  }

  // Note togglers
  if (addNoteBtn) {
    addNoteBtn.addEventListener("click", () => {
      inlineNoteContainer.classList.remove("hidden");
      newNoteText.focus();
    });
  }

  if (cancelNoteBtn) {
    cancelNoteBtn.addEventListener("click", () => {
      inlineNoteContainer.classList.add("hidden");
      newNoteText.value = "";
    });
  }

  if (saveNoteBtn) {
    saveNoteBtn.addEventListener("click", async () => {
      const text = newNoteText.value.trim();
      if (!text) {
        showToast("Please enter note text.", "alert-circle");
        return;
      }

      try {
        const response = await fetch(`/api/leads/${state.currentLeadDetailId}/notes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: text, title: "Interaction Update" })
        });

        if (response.ok) {
          showToast("Note added to SQL history.", "check-circle");
          newNoteText.value = "";
          inlineNoteContainer.classList.add("hidden");
          await renderLeadDetails(state.currentLeadDetailId);
        } else {
          showToast("Failed to append note.", "alert-circle");
        }
      } catch (err) {
        console.error(err);
        showToast("Error saving note.", "alert-circle");
      }
    });
  }
}

// Modal popup: Add Exhibition
function initExhibitionModal() {
  const modal = document.getElementById("exhibition-modal");
  const openBtn = document.getElementById("exhibition-add-btn");
  const closeBtn = document.getElementById("btn-close-exh-modal");
  const cancelBtn = document.getElementById("btn-cancel-exh-modal");
  const saveBtn = document.getElementById("btn-save-exh-modal");
  const form = document.getElementById("add-exhibition-form");

  if (!modal) return;

  const openModal = () => {
    form.reset();
    modal.classList.remove("hidden");
  };

  const closeModal = () => {
    modal.classList.add("hidden");
  };

  if (openBtn) openBtn.addEventListener("click", openModal);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

  if (saveBtn) {
    saveBtn.addEventListener("click", async () => {
      const name = document.getElementById("modal-exh-name").value.trim();
      const location = document.getElementById("modal-exh-location").value.trim();
      const dateRange = document.getElementById("modal-exh-date").value.trim();
      const quality = document.getElementById("modal-exh-quality").value;
      const status = document.getElementById("modal-exh-status").value;

      if (!name || !location || !dateRange) {
        showToast("Please fill in all required fields.", "alert-circle");
        return;
      }

      const newExh = { name, location, dateRange, quality, status };

      try {
        const response = await fetch('/api/exhibitions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newExh)
        });

        if (response.ok) {
          showToast(`Exhibition "${name}" saved successfully!`, "check-circle");
          closeModal();
          
          // Re-fetch dropdowns and lists
          await fetchInitialData();
          await renderExhibitions();
        } else {
          showToast("Failed to save exhibition.", "alert-circle");
        }
      } catch (err) {
        console.error(err);
        showToast("Network error creating exhibition.", "alert-circle");
      }
    });
  }
}

// Notifications panel toggle dropdown and mark as read
function initNotificationsSystem() {
  const bellBtn = document.getElementById("notifications-bell");
  const panel = document.getElementById("notifications-dropdown-panel");
  const list = document.getElementById("notifications-list");
  const markReadBtn = document.getElementById("btn-mark-all-read");

  if (!bellBtn || !panel) return;

  const togglePanel = async (e) => {
    e.stopPropagation();
    const isOpening = panel.classList.contains("hidden");
    panel.classList.toggle("hidden");

    if (isOpening) {
      await loadNotifications();
      // Mark read when panel is opened
      await markNotificationsAsRead();
    }
  };

  bellBtn.addEventListener("click", togglePanel);

  // Close panel if clicked outside
  document.addEventListener("click", (e) => {
    if (!panel.classList.contains("hidden") && !panel.contains(e.target) && !bellBtn.contains(e.target)) {
      panel.classList.add("hidden");
    }
  });

  if (markReadBtn) {
    markReadBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await markNotificationsAsRead();
      await loadNotifications();
    });
  }

  async function loadNotifications() {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const notifs = await res.json();
        list.innerHTML = "";

        if (notifs.length === 0) {
          list.innerHTML = `<div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 12px;">No alerts yet.</div>`;
          return;
        }

        notifs.forEach(notif => {
          const item = document.createElement("div");
          item.className = `notification-item ${notif.read === 0 ? 'unread' : ''}`;
          item.innerHTML = `
            <span class="notif-bullet ${notif.type}"></span>
            <div class="notif-text-wrapper">
              <span class="notif-msg">${notif.message}</span>
              <span class="notif-time">${notif.date}</span>
            </div>
          `;
          list.appendChild(item);
        });
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function markNotificationsAsRead() {
    try {
      const response = await fetch('/api/notifications/read', { method: 'POST' });
      if (response.ok) {
        const bellDot = document.getElementById("bell-dot");
        if (bellDot) bellDot.classList.add("hidden");
      }
    } catch (err) {
      console.error(err);
    }
  }
}

async function checkUnreadNotificationsCount() {
  try {
    const res = await fetch('/api/notifications');
    if (res.ok) {
      const notifs = await res.json();
      const unreadCount = notifs.filter(n => n.read === 0).length;
      const bellDot = document.getElementById("bell-dot");
      if (bellDot) {
        if (unreadCount > 0) bellDot.classList.remove("hidden");
        else bellDot.classList.add("hidden");
      }
    }
  } catch (err) {
    console.error(err);
  }
}

// Card image zoom Lightbox Modal
function initCardZoomLightbox() {
  const modal = document.getElementById("card-zoom-modal");
  const openZoomBtn = document.getElementById("btn-zoom-card");
  const openExpandBtn = document.getElementById("btn-expand-card");
  const cardWrapper = document.getElementById("scanned-card-container");
  const closeBtn = document.getElementById("btn-close-zoom-modal");
  const lightboxImg = document.getElementById("zoom-lightbox-img");

  if (!modal) return;

  const openLightbox = () => {
    const detailCardImg = document.getElementById("detail-card-img");
    if (detailCardImg) {
      lightboxImg.src = detailCardImg.src;
      modal.classList.remove("hidden");
    }
  };

  const closeLightbox = () => {
    modal.classList.add("hidden");
  };

  if (openZoomBtn) openZoomBtn.addEventListener("click", openLightbox);
  if (openExpandBtn) openExpandBtn.addEventListener("click", openLightbox);
  if (cardWrapper) cardWrapper.addEventListener("click", openLightbox);
  if (closeBtn) closeBtn.addEventListener("click", closeLightbox);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeLightbox();
  });
}

// Bulk action checklists manager
function initBulkActionsBar() {
  const selectAll = document.getElementById("select-all-leads");
  const toolbar = document.getElementById("bulk-actions-toolbar");
  const countLabel = document.getElementById("bulk-selected-count");
  const closeBarBtn = document.getElementById("btn-close-bulk-bar");
  const deleteBtn = document.getElementById("btn-bulk-delete");
  const exportBtn = document.getElementById("btn-bulk-export");

  if (!toolbar) return;

  if (closeBarBtn) {
    closeBarBtn.addEventListener("click", () => {
      // Uncheck all
      const checkboxes = document.querySelectorAll(".lead-row-checkbox");
      checkboxes.forEach(cb => cb.checked = false);
      if (selectAll) selectAll.checked = false;
      updateBulkActionsVisibility();
    });
  }

  if (deleteBtn) {
    deleteBtn.addEventListener("click", async () => {
      const checkedBoxes = document.querySelectorAll(".lead-row-checkbox:checked");
      const count = checkedBoxes.length;

      if (confirm(`Are you sure you want to permanently delete these ${count} selected lead records? This cannot be undone.`)) {
        try {
          showToast(`Deleting ${count} records...`, "trash");
          
          for (let cb of checkedBoxes) {
            const leadId = cb.value;
            await fetch(`/api/leads/${leadId}`, { method: 'DELETE' });
          }

          showToast("Selected leads deleted successfully.", "check-circle");
          
          await fetchInitialData();
          state.leadsPagination.currentPage = 1;
          await renderLeadsTable();
        } catch (err) {
          console.error(err);
          showToast("Error deleting records.", "alert-circle");
        }
      }
    });
  }

  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const searchVal = document.getElementById("lead-search-input") ? document.getElementById("lead-search-input").value.trim() : "";
      const exhFilter = document.getElementById("filter-exhibition") ? document.getElementById("filter-exhibition").value : "all";
      const statusFilter = document.getElementById("filter-status") ? document.getElementById("filter-status").value : "all";

      let exportUrl = `/api/leads/export?search=${encodeURIComponent(searchVal)}&exhibition=${encodeURIComponent(exhFilter)}&status=${encodeURIComponent(statusFilter)}`;
      
      // Open link to trigger CSV file download directly
      window.location.href = exportUrl;
      showToast("CSV leads file export generated.", "download");
    });
  }
}

// Check how many lead rows checked and update bar
function updateBulkActionsVisibility() {
  const toolbar = document.getElementById("bulk-actions-toolbar");
  const countLabel = document.getElementById("bulk-selected-count");
  if (!toolbar) return;

  const checkedBoxes = document.querySelectorAll(".lead-row-checkbox:checked");
  const count = checkedBoxes.length;

  if (count > 0) {
    countLabel.textContent = `${count} lead${count > 1 ? 's' : ''} selected`;
    toolbar.classList.remove("hidden");
  } else {
    toolbar.classList.add("hidden");
  }
}

// Toast helper
function showToast(message, iconName = "info") {
  const toast = document.getElementById("notification-toast");
  const toastMessage = document.getElementById("toast-message");
  const toastIcon = document.getElementById("toast-icon");

  if (!toast || !toastMessage) return;

  toastMessage.textContent = message;
  toastIcon.setAttribute("data-lucide", iconName);
  lucide.createIcons();

  toast.classList.remove("hidden");
  toast.style.bottom = "24px";
  toast.style.opacity = "1";

  setTimeout(() => {
    toast.style.bottom = "-60px";
    toast.style.opacity = "0";
    setTimeout(() => {
      toast.classList.add("hidden");
    }, 300);
  }, 3000);
}

// Setup custom click callbacks
const teamBtn = document.getElementById("btn-team-analytics");
if (teamBtn) teamBtn.addEventListener("click", () => showToast("Opening team analytics reports...", "trending-up"));

const helpBtn = document.getElementById("help-center-btn");
if (helpBtn) helpBtn.addEventListener("click", e => { e.preventDefault(); showToast("Loading help documents...", "help-circle"); });

const launcher = document.getElementById("app-launcher");
if (launcher) launcher.addEventListener("click", () => showToast("Opening app configuration...", "grid"));

// Save profile settings & toggles
const saveSettingsBtn = document.getElementById("settings-save-profile");
if (saveSettingsBtn) {
  saveSettingsBtn.addEventListener("click", async () => {
    const name = document.getElementById("settings-username").value.trim();
    const email = document.getElementById("settings-email").value.trim();
    
    const autoSave = document.getElementById("settings-autosave").checked;
    const confidenceThreshold = document.getElementById("settings-threshold").checked;
    const contactEnrichment = document.getElementById("settings-enrichment").checked;

    if (!name || !email) {
      showToast("Username and email are required.", "alert-circle");
      return;
    }

    const data = {
      displayName: name,
      email: email,
      autoSave: autoSave,
      confidenceThreshold: confidenceThreshold,
      contactEnrichment: contactEnrichment
    };

    try {
      const response = await fetch('/api/settings/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (response.ok) {
        document.querySelector(".user-name").textContent = name;
        showToast("Profile settings saved directly to SQLite.", "check-circle");
      } else {
        showToast("Failed to save profile.", "alert-circle");
      }
    } catch (err) {
      console.error(err);
    }
  });
}

// Navigation links actions (Analytics / Recent / Exports)
const topNavRecent = document.getElementById("topnav-recent");
if (topNavRecent) {
  topNavRecent.addEventListener("click", async (e) => {
    e.preventDefault();
    document.querySelectorAll(".top-nav-link").forEach(l => l.classList.remove("active"));
    topNavRecent.classList.add("active");

    state.leadsFilterRecent = true;
    state.leadsPagination.currentPage = 1;
    
    // Switch to Lead Dashboard
    document.getElementById("nav-dashboard").click();
  });
}

const topNavAnalytics = document.getElementById("topnav-analytics");
if (topNavAnalytics) {
  topNavAnalytics.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelectorAll(".top-nav-link").forEach(l => l.classList.remove("active"));
    topNavAnalytics.classList.add("active");
    // Switch to Exhibitions View
    document.getElementById("nav-exhibitions").click();
  });
}

const topNavExports = document.getElementById("topnav-exports");
if (topNavExports) {
  topNavExports.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelectorAll(".top-nav-link").forEach(l => l.classList.remove("active"));
    topNavExports.classList.add("active");
    showToast("Preparing exports log...", "download");
  });
}

// Main bulk export button in leads dashboard
const bulkExportBtn = document.getElementById("leads-bulk-export");
if (bulkExportBtn) {
  bulkExportBtn.addEventListener("click", () => {
    const searchVal = document.getElementById("lead-search-input") ? document.getElementById("lead-search-input").value.trim() : "";
    const exhFilter = document.getElementById("filter-exhibition") ? document.getElementById("filter-exhibition").value : "all";
    const statusFilter = document.getElementById("filter-status") ? document.getElementById("filter-status").value : "all";

    let exportUrl = `/api/leads/export?search=${encodeURIComponent(searchVal)}&exhibition=${encodeURIComponent(exhFilter)}&status=${encodeURIComponent(statusFilter)}`;
    window.location.href = exportUrl;
    showToast("CSV export generated successfully.", "download");
  });
}

// Exhibitions export button
const exhExportBtn = document.getElementById("exhibitions-export-btn");
if (exhExportBtn) {
  exhExportBtn.addEventListener("click", () => {
    window.location.href = '/api/exhibitions/export';
    showToast("Exhibitions CSV exported.", "download");
  });
}

const exhFilterBtn = document.getElementById("exhibitions-filter-btn");
if (exhFilterBtn) {
  exhFilterBtn.addEventListener("click", () => {
    showToast("Toggling exhibitions filter controls...", "sliders-horizontal");
  });
}
