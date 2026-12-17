import {
  MATCHES,
  STAND_BLOCKS,
  TIER_CONFIG,
  generateSeatGrid,
  getAvailableCount,
  getSectionPrice,
  getSeatWorldPosition,
  getRowLabel,
  formatINR
} from './stadiumData.js';
import { EdenGardens3D } from './stadium3d.js';

const MAX_SEATS = 6;

const state = {
  match: MATCHES[0],
  filterTier: 'all',
  selectedBlockId: null,
  selectedTierId: null,
  focusedSeat: null, // { blockId, tierId, rowIndex, seatIndex, rowLabel, seatNumber, price, status }
  cart: [], // array of seat objects
  bookedSeatIds: new Set(), // seats confirmed in this session
  promoDiscount: 0,
  promoCode: '',
  inSeatView: false,
  lastBookedSeats: []
};

// DOM refs
const el = {
  stadiumCanvas: document.getElementById('stadiumCanvas'),
  matchSelector: document.getElementById('matchSelector'),
  matchBannerChip: document.getElementById('matchBannerChip'),
  hoverTooltip: document.getElementById('hoverTooltip'),
  overviewOverlay: document.getElementById('overviewOverlay'),
  seatViewHud: document.getElementById('seatViewHud'),
  hudSeatTitle: document.getElementById('hudSeatTitle'),
  hudSeatMeta: document.getElementById('hudSeatMeta'),
  hudRowDownBtn: document.getElementById('hudRowDownBtn'),
  hudRowUpBtn: document.getElementById('hudRowUpBtn'),
  hudRowBadge: document.getElementById('hudRowBadge'),
  hudSeatPrevBtn: document.getElementById('hudSeatPrevBtn'),
  hudSeatNextBtn: document.getElementById('hudSeatNextBtn'),
  hudSeatBadge: document.getElementById('hudSeatBadge'),
  fovSlider: document.getElementById('fovSlider'),
  hudResetLookBtn: document.getElementById('hudResetLookBtn'),
  hudToggleSeatCartBtn: document.getElementById('hudToggleSeatCartBtn'),
  exitSeatViewBtn: document.getElementById('exitSeatViewBtn'),
  resetCameraBtn: document.getElementById('resetCameraBtn'),

  standListView: document.getElementById('standListView'),
  seatPickerView: document.getElementById('seatPickerView'),
  tierFilterTabs: document.getElementById('tierFilterTabs'),
  standCardsList: document.getElementById('standCardsList'),

  backToStandsBtn: document.getElementById('backToStandsBtn'),
  selectedBlockName: document.getElementById('selectedBlockName'),
  selectedBlockGate: document.getElementById('selectedBlockGate'),
  selectedBlockSightline: document.getElementById('selectedBlockSightline'),
  sectionTierTabs: document.getElementById('sectionTierTabs'),
  autoPreviewCheck: document.getElementById('autoPreviewCheck'),
  sectionAvailCount: document.getElementById('sectionAvailCount'),
  seatGridWrap: document.getElementById('seatGridWrap'),
  focusedSeatBar: document.getElementById('focusedSeatBar'),
  focusedSeatLabel: document.getElementById('focusedSeatLabel'),
  focusedSeatPrice: document.getElementById('focusedSeatPrice'),
  previewFocusedSeatBtn: document.getElementById('previewFocusedSeatBtn'),

  cartItemsStrip: document.getElementById('cartItemsStrip'),
  footerSubtotal: document.getElementById('footerSubtotal'),
  headerCartCount: document.getElementById('headerCartCount'),
  headerCartTotal: document.getElementById('headerCartTotal'),
  proceedCheckoutBtn: document.getElementById('proceedCheckoutBtn'),
  openCheckoutBtn: document.getElementById('openCheckoutBtn'),

  checkoutModal: document.getElementById('checkoutModal'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  checkoutFormStep: document.getElementById('checkoutFormStep'),
  ticketSuccessStep: document.getElementById('ticketSuccessStep'),
  modalMatchSummary: document.getElementById('modalMatchSummary'),
  checkoutSeatList: document.getElementById('checkoutSeatList'),
  promoInput: document.getElementById('promoInput'),
  applyPromoBtn: document.getElementById('applyPromoBtn'),
  promoFeedback: document.getElementById('promoFeedback'),
  priceBreakdown: document.getElementById('priceBreakdown'),
  bookingForm: document.getElementById('bookingForm'),
  buyerName: document.getElementById('buyerName'),
  buyerEmail: document.getElementById('buyerEmail'),
  buyerPhone: document.getElementById('buyerPhone'),
  bookingRefText: document.getElementById('bookingRefText'),
  ticketMatchTitle: document.getElementById('ticketMatchTitle'),
  ticketMatchDate: document.getElementById('ticketMatchDate'),
  ticketMetaGrid: document.getElementById('ticketMetaGrid'),
  ticketHolderName: document.getElementById('ticketHolderName'),
  ticketQrCanvas: document.getElementById('ticketQrCanvas'),
  viewBookedSeat3dBtn: document.getElementById('viewBookedSeat3dBtn'),
  bookMoreBtn: document.getElementById('bookMoreBtn')
};

// Initialize 3D Stadium
const stadium3D = new EdenGardens3D(el.stadiumCanvas, {
  onSectionHover: handleSectionHover,
  onSectionSelect: (blockId, tierId) => openSection(blockId, tierId, true)
});

function getBlock(blockId) {
  return STAND_BLOCKS.find((b) => b.id === blockId);
}

function isSeatBooked(seatId) {
  return state.bookedSeatIds.has(`${state.match.id}:${seatId}`);
}

function isSeatInCart(seatId) {
  return state.cart.some((s) => s.id === seatId);
}

// Render Match Selector
function renderMatchSelector() {
  el.matchSelector.innerHTML = MATCHES.map(
    (m) => `
    <button class="match-pill ${m.id === state.match.id ? 'active' : ''}" data-match="${m.id}" type="button">
      <strong>${m.shortTitle}</strong>
      <span>${m.date} • ${m.bannerTag}</span>
    </button>`
  ).join('');

  el.matchBannerChip.innerHTML = `
    <strong>${state.match.title}</strong>
    <span>${state.match.date} • ${state.match.time} • Gates: ${state.match.gatesOpen}</span>
  `;

  el.matchSelector.querySelectorAll('.match-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = MATCHES.find((item) => item.id === btn.dataset.match);
      if (!m || m.id === state.match.id) return;
      state.match = m;
      state.cart = [];
      state.focusedSeat = null;
      state.promoDiscount = 0;
      state.promoCode = '';
      stadium3D.setMatch(m);
      setLightingUI(m.defaultLighting);
      renderMatchSelector();
      renderStandCards();
      if (state.selectedBlockId && state.selectedTierId) {
        renderSeatPicker();
      }
      renderCart();
    });
  });
}

function setLightingUI(mode) {
  stadium3D.setLightingMode(mode);
  document.querySelectorAll('.light-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.light === mode);
  });
}

// Hover tooltip on 3D canvas
function handleSectionHover(info) {
  if (!info || state.inSeatView) {
    el.hoverTooltip.classList.add('hidden');
    return;
  }
  const block = getBlock(info.blockId);
  const tier = TIER_CONFIG[info.tierId];
  if (!block || !tier) return;

  const price = getSectionPrice(block, info.tierId, state.match);
  const avail = getAvailableCount(state.match, block, info.tierId);

  el.hoverTooltip.innerHTML = `
    <h4>${block.name}</h4>
    <div class="tt-tier">${tier.label} • ${block.sightline}</div>
    <div class="tt-meta">
      <span class="tt-price">${formatINR(price)}</span>
      <span>${avail} seats available</span>
    </div>
    <div class="tt-hint">Click to zoom &amp; preview seat views</div>
  `;

  const x = Math.min(info.clientX + 16, window.innerWidth - 250);
  const y = Math.min(info.clientY + 16, window.innerHeight - 130);
  el.hoverTooltip.style.left = `${x}px`;
  el.hoverTooltip.style.top = `${y}px`;
  el.hoverTooltip.classList.remove('hidden');
}

// Render Stand Cards List
function renderStandCards() {
  const filter = state.filterTier;
  const filteredBlocks = STAND_BLOCKS.filter((block) => {
    if (filter === 'all') return true;
    return Boolean(block.tiers[filter]);
  });

  el.standCardsList.innerHTML = filteredBlocks
    .map((block) => {
      const tierKeys = Object.keys(block.tiers).filter((t) => filter === 'all' || t === filter);
      const tierBtns = tierKeys
        .map((tierId) => {
          const tier = TIER_CONFIG[tierId];
          const price = getSectionPrice(block, tierId, state.match);
          const avail = getAvailableCount(state.match, block, tierId);
          return `
            <button class="tier-select-btn" data-block="${block.id}" data-tier="${tierId}" type="button">
              <span class="t-name">${tier.label}</span>
              <span class="t-price">${formatINR(price)}</span>
              <span class="t-avail">${avail} seats left • ★ ${block.tiers[tierId].viewRating}</span>
            </button>`;
        })
        .join('');

      return `
        <article class="stand-card">
          <div class="stand-card-top">
            <h3>${block.name}</h3>
            <span class="stand-gate">${block.gate}</span>
          </div>
          <p class="stand-sightline">${block.sightline}</p>
          <div class="stand-tier-buttons">${tierBtns}</div>
        </article>`;
    })
    .join('');

  el.standCardsList.querySelectorAll('.tier-select-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      openSection(btn.dataset.block, btn.dataset.tier, true);
    });
  });
}

// Open Block + Tier Seat Picker
function openSection(blockId, tierId, focusCam = true) {
  const block = getBlock(blockId);
  if (!block || !block.tiers[tierId]) return;

  state.selectedBlockId = blockId;
  state.selectedTierId = tierId;
  state.focusedSeat = null;

  if (state.inSeatView) {
    exitSeatView(false);
  }

  stadium3D.selectSection(blockId, tierId, focusCam);

  el.standListView.classList.add('hidden');
  el.seatPickerView.classList.remove('hidden');
  renderSeatPicker();
}

function renderSeatPicker() {
  const block = getBlock(state.selectedBlockId);
  const tierId = state.selectedTierId;
  const tierInfo = block.tiers[tierId];

  el.selectedBlockName.textContent = block.name;
  el.selectedBlockGate.textContent = block.gate;
  el.selectedBlockSightline.textContent = `${block.sightline} — ${tierInfo.viewNote}`;

  // Tier switcher inside block
  el.sectionTierTabs.innerHTML = Object.keys(block.tiers)
    .map((tid) => {
      const t = TIER_CONFIG[tid];
      const p = getSectionPrice(block, tid, state.match);
      return `
        <button class="sec-tier-tab ${tid === tierId ? 'active' : ''}" data-tier="${tid}" type="button">
          ${t.shortLabel} (${formatINR(p)})
        </button>`;
    })
    .join('');

  el.sectionTierTabs.querySelectorAll('.sec-tier-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      openSection(block.id, btn.dataset.tier, true);
    });
  });

  // Build seat grid
  const rows = generateSeatGrid(state.match, block, tierId);
  let availCount = 0;

  el.seatGridWrap.innerHTML = rows
    .map((row) => {
      const seatsHtml = row.seats
        .map((seat) => {
          const booked = seat.status === 'sold' || isSeatBooked(seat.id);
          if (!booked) availCount++;
          const selected = isSeatInCart(seat.id);
          const focused = state.focusedSeat && state.focusedSeat.id === seat.id;
          let cls = 'seat-btn ';
          if (booked) cls += 'sold';
          else if (selected) cls += 'selected';
          else if (seat.isBestView) cls += 'best';
          else cls += 'avail';
          if (focused) cls += ' focused-ring';

          return `<button class="${cls}" data-row="${row.rowIndex}" data-seat="${seat.seatIndex}" ${
            booked ? 'disabled' : ''
          } title="${block.name} • Row ${row.rowLabel} Seat ${seat.seatNumber} (${
            booked ? 'Booked' : formatINR(seat.price)
          })" type="button">${seat.seatNumber}</button>`;
        })
        .join('');

      return `
        <div class="seat-row">
          <span class="row-label">${row.rowLabel}</span>
          <div class="row-seats">${seatsHtml}</div>
        </div>`;
    })
    .join('');

  el.sectionAvailCount.textContent = `${availCount} available`;

  // Bind seat clicks
  el.seatGridWrap.querySelectorAll('.seat-btn:not(.sold)').forEach((btn) => {
    btn.addEventListener('click', () => {
      const r = Number(btn.dataset.row);
      const s = Number(btn.dataset.seat);
      const seatObj = rows[r].seats[s];
      handleSeatClick(seatObj);
    });
  });

  updateFocusedSeatBar();
}

function handleSeatClick(seatObj) {
  state.focusedSeat = seatObj;

  // Toggle in cart
  if (isSeatInCart(seatObj.id)) {
    state.cart = state.cart.filter((item) => item.id !== seatObj.id);
  } else {
    if (state.cart.length >= MAX_SEATS) {
      alert(`You can book up to ${MAX_SEATS} seats per transaction.`);
    } else {
      state.cart.push(seatObj);
    }
  }

  renderSeatPicker();
  renderCart();

  // Fly into 3D Seat View if auto-preview is enabled
  if (el.autoPreviewCheck.checked) {
    enterSeatView(seatObj);
  } else {
    const block = getBlock(seatObj.blockId);
    stadium3D.previewSeat(block, seatObj.tierId, seatObj.rowIndex, seatObj.seatIndex, false);
  }
}

function updateFocusedSeatBar() {
  if (!state.focusedSeat) {
    el.focusedSeatBar.classList.add('hidden');
    return;
  }
  const s = state.focusedSeat;
  el.focusedSeatLabel.textContent = `Row ${s.rowLabel} • Seat ${s.seatNumber} (${TIER_CONFIG[s.tierId].shortLabel})`;
  el.focusedSeatPrice.textContent = formatINR(s.price);
  el.focusedSeatBar.classList.remove('hidden');
}

// Enter First-Person 3D Seat View
function enterSeatView(seatObj) {
  const block = getBlock(seatObj.blockId);
  if (!block) return;

  state.focusedSeat = seatObj;
  state.inSeatView = true;

  // Compute exact pitch distance
  const pos = getSeatWorldPosition(block, seatObj.tierId, seatObj.rowIndex, seatObj.seatIndex);
  const pitchDist = Math.round(Math.hypot(pos.x, pos.z));
  const tier = TIER_CONFIG[seatObj.tierId];

  el.overviewOverlay.classList.add('hidden');
  el.hoverTooltip.classList.add('hidden');
  el.seatViewHud.classList.remove('hidden');

  el.hudSeatTitle.textContent = `${block.name} • ${tier.label} • Row ${seatObj.rowLabel} • Seat ${seatObj.seatNumber}`;
  el.hudSeatMeta.textContent = `Distance to Pitch: ~${pitchDist}m • Elevation: ${Math.round(pos.y)}m • ${block.sightline} • Drag view to look around`;

  el.hudRowBadge.textContent = `Row ${seatObj.rowLabel}`;
  el.hudSeatBadge.textContent = `#${seatObj.seatNumber}`;
  el.hudRowDownBtn.disabled = seatObj.rowIndex <= 0;
  el.hudRowUpBtn.disabled = seatObj.rowIndex >= tier.rows - 1;
  el.hudSeatPrevBtn.disabled = seatObj.seatIndex <= 0;
  el.hudSeatNextBtn.disabled = seatObj.seatIndex >= tier.seatsPerRow - 1;

  el.fovSlider.value = '52';
  stadium3D.setSeatZoomFov(52);
  stadium3D.previewSeat(block, seatObj.tierId, seatObj.rowIndex, seatObj.seatIndex, true);

  updateHudCartButton();
}

function updateHudCartButton() {
  if (!state.focusedSeat) return;
  const inCart = isSeatInCart(state.focusedSeat.id);
  const booked = isSeatBooked(state.focusedSeat.id) || state.focusedSeat.status === 'sold';

  if (booked) {
    el.hudToggleSeatCartBtn.textContent = 'Seat Already Booked';
    el.hudToggleSeatCartBtn.disabled = true;
    el.hudToggleSeatCartBtn.classList.remove('in-cart');
  } else if (inCart) {
    el.hudToggleSeatCartBtn.disabled = false;
    el.hudToggleSeatCartBtn.textContent = `✓ Selected (${formatINR(state.focusedSeat.price)})`;
    el.hudToggleSeatCartBtn.classList.add('in-cart');
  } else {
    el.hudToggleSeatCartBtn.disabled = false;
    el.hudToggleSeatCartBtn.textContent = `+ Select Seat (${formatINR(state.focusedSeat.price)})`;
    el.hudToggleSeatCartBtn.classList.remove('in-cart');
  }
}

function exitSeatView(moveCamera = true) {
  state.inSeatView = false;
  el.seatViewHud.classList.add('hidden');
  el.overviewOverlay.classList.remove('hidden');
  if (moveCamera) {
    stadium3D.exitSeatView();
  }
}

function stepSeatInView(dRow, dSeat) {
  if (!state.focusedSeat) return;
  const block = getBlock(state.focusedSeat.blockId);
  const tierId = state.focusedSeat.tierId;
  const tier = TIER_CONFIG[tierId];

  const nextRow = Math.max(0, Math.min(tier.rows - 1, state.focusedSeat.rowIndex + dRow));
  const nextSeat = Math.max(0, Math.min(tier.seatsPerRow - 1, state.focusedSeat.seatIndex + dSeat));

  const grid = generateSeatGrid(state.match, block, tierId);
  const targetSeat = grid[nextRow].seats[nextSeat];
  enterSeatView(targetSeat);
  if (state.selectedBlockId === block.id && state.selectedTierId === tierId) {
    renderSeatPicker();
  }
}

// Cart & Pricing
function getPricingSummary() {
  const subtotal = state.cart.reduce((sum, s) => sum + s.price, 0);
  const discount = Math.round(subtotal * state.promoDiscount);
  const discounted = subtotal - discount;
  const convenienceFee = Math.round(discounted * 0.04);
  const gst = Math.round(convenienceFee * 0.18);
  const grandTotal = discounted + convenienceFee + gst;
  return { subtotal, discount, convenienceFee, gst, grandTotal };
}

function renderCart() {
  const { subtotal } = getPricingSummary();
  el.footerSubtotal.textContent = formatINR(subtotal);
  el.headerCartCount.textContent = `${state.cart.length} ${state.cart.length === 1 ? 'Seat' : 'Seats'}`;
  el.headerCartTotal.textContent = formatINR(subtotal);
  el.proceedCheckoutBtn.disabled = state.cart.length === 0;

  if (state.cart.length === 0) {
    el.cartItemsStrip.innerHTML = `<span class="cart-empty-hint">Select up to ${MAX_SEATS} seats to book your Eden Gardens experience</span>`;
    return;
  }

  el.cartItemsStrip.innerHTML = state.cart
    .map((s) => {
      const block = getBlock(s.blockId);
      return `
        <span class="cart-seat-chip">
          <span>${block.shortName} • ${s.rowLabel}${s.seatNumber}</span>
          <button class="cart-chip-eye" data-id="${s.id}" title="View from this seat in 3D" type="button">👁️</button>
          <button class="cart-chip-del" data-id="${s.id}" title="Remove seat" type="button">✕</button>
        </span>`;
    })
    .join('');

  el.cartItemsStrip.querySelectorAll('.cart-chip-eye').forEach((btn) => {
    btn.addEventListener('click', () => {
      const seat = state.cart.find((s) => s.id === btn.dataset.id);
      if (seat) {
        if (state.selectedBlockId !== seat.blockId || state.selectedTierId !== seat.tierId) {
          openSection(seat.blockId, seat.tierId, false);
        }
        enterSeatView(seat);
      }
    });
  });

  el.cartItemsStrip.querySelectorAll('.cart-chip-del').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cart = state.cart.filter((s) => s.id !== btn.dataset.id);
      renderCart();
      if (state.selectedBlockId && state.selectedTierId) renderSeatPicker();
      if (state.inSeatView) updateHudCartButton();
    });
  });
}

// Checkout Modal
function openCheckoutModal() {
  if (state.cart.length === 0) return;
  el.checkoutFormStep.classList.remove('hidden');
  el.ticketSuccessStep.classList.add('hidden');
  el.modalMatchSummary.textContent = `${state.match.title} • ${state.match.date} • ${state.match.time}`;
  renderCheckoutSummary();
  el.checkoutModal.classList.remove('hidden');
}

function renderCheckoutSummary() {
  el.checkoutSeatList.innerHTML = state.cart
    .map(
      (s) => `
      <div class="checkout-seat-item">
        <span><strong>${s.blockName}</strong> (${TIER_CONFIG[s.tierId].shortLabel}) — Row ${s.rowLabel}, Seat ${s.seatNumber}</span>
        <strong>${formatINR(s.price)}</strong>
      </div>`
    )
    .join('');

  const { subtotal, discount, convenienceFee, gst, grandTotal } = getPricingSummary();
  el.priceBreakdown.innerHTML = `
    <div class="pb-row"><span>Tickets (${state.cart.length})</span><span>${formatINR(subtotal)}</span></div>
    ${discount > 0 ? `<div class="pb-row" style="color:#34d399"><span>Promo (${state.promoCode})</span><span>-${formatINR(discount)}</span></div>` : ''}
    <div class="pb-row"><span>Convenience Fee (4%)</span><span>${formatINR(convenienceFee)}</span></div>
    <div class="pb-row"><span>GST on Fee (18%)</span><span>${formatINR(gst)}</span></div>
    <div class="pb-row total"><span>Payable Total</span><span>${formatINR(grandTotal)}</span></div>
  `;
}

function drawTicketQR(refText) {
  const ctx = el.ticketQrCanvas.getContext('2d');
  const size = 140;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const cells = 15;
  const cellSize = Math.floor((size - 16) / cells);
  const offset = 8;

  // Deterministic pseudo-QR matrix from booking ref
  let seed = 0;
  for (let i = 0; i < refText.length; i++) seed = (seed * 31 + refText.charCodeAt(i)) % 100000;

  ctx.fillStyle = '#0f172a';
  const drawFinder = (gx, gy) => {
    ctx.fillRect(offset + gx * cellSize, offset + gy * cellSize, 3 * cellSize, 3 * cellSize);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(offset + (gx + 0.6) * cellSize, offset + (gy + 0.6) * cellSize, 1.8 * cellSize, 1.8 * cellSize);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(offset + (gx + 1) * cellSize, offset + (gy + 1) * cellSize, cellSize, cellSize);
  };
  drawFinder(0, 0);
  drawFinder(cells - 3, 0);
  drawFinder(0, cells - 3);

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inFinder =
        (r < 4 && c < 4) || (r < 4 && c >= cells - 4) || (r >= cells - 4 && c < 4);
      if (inFinder) continue;
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      if (seed % 3 !== 0) {
        ctx.fillRect(offset + c * cellSize, offset + r * cellSize, cellSize - 1, cellSize - 1);
      }
    }
  }
}

// Event Listeners
document.querySelectorAll('.light-btn').forEach((btn) => {
  btn.addEventListener('click', () => setLightingUI(btn.dataset.light));
});

el.tierFilterTabs.querySelectorAll('.filter-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.filterTier = btn.dataset.filter;
    el.tierFilterTabs.querySelectorAll('.filter-chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderStandCards();
  });
});

el.backToStandsBtn.addEventListener('click', () => {
  state.selectedBlockId = null;
  state.selectedTierId = null;
  state.focusedSeat = null;
  if (state.inSeatView) exitSeatView(false);
  stadium3D.selectSection(null, null, false);
  el.seatPickerView.classList.add('hidden');
  el.standListView.classList.remove('hidden');
});

el.resetCameraBtn.addEventListener('click', () => {
  if (state.inSeatView) exitSeatView(false);
  stadium3D.resetOverview();
});

el.previewFocusedSeatBtn.addEventListener('click', () => {
  if (state.focusedSeat) enterSeatView(state.focusedSeat);
});

el.exitSeatViewBtn.addEventListener('click', () => exitSeatView(true));
el.hudRowDownBtn.addEventListener('click', () => stepSeatInView(-1, 0));
el.hudRowUpBtn.addEventListener('click', () => stepSeatInView(1, 0));
el.hudSeatPrevBtn.addEventListener('click', () => stepSeatInView(0, -1));
el.hudSeatNextBtn.addEventListener('click', () => stepSeatInView(0, 1));
el.hudResetLookBtn.addEventListener('click', () => stadium3D.resetSeatLook());
el.fovSlider.addEventListener('input', (e) => stadium3D.setSeatZoomFov(Number(e.target.value)));

el.hudToggleSeatCartBtn.addEventListener('click', () => {
  if (!state.focusedSeat) return;
  const s = state.focusedSeat;
  if (isSeatInCart(s.id)) {
    state.cart = state.cart.filter((item) => item.id !== s.id);
  } else if (state.cart.length < MAX_SEATS) {
    state.cart.push(s);
  } else {
    alert(`Maximum ${MAX_SEATS} seats per booking.`);
    return;
  }
  updateHudCartButton();
  renderCart();
  if (state.selectedBlockId === s.blockId && state.selectedTierId === s.tierId) {
    renderSeatPicker();
  }
});

el.proceedCheckoutBtn.addEventListener('click', openCheckoutModal);
el.openCheckoutBtn.addEventListener('click', openCheckoutModal);
el.closeModalBtn.addEventListener('click', () => el.checkoutModal.classList.add('hidden'));

el.applyPromoBtn.addEventListener('click', () => {
  const code = el.promoInput.value.trim().toUpperCase();
  if (code === 'EDEN10') {
    state.promoDiscount = 0.1;
    state.promoCode = 'EDEN10';
    el.promoFeedback.textContent = '✓ EDEN10 applied — 10% off ticket subtotal!';
    el.promoFeedback.style.color = '#34d399';
  } else {
    state.promoDiscount = 0;
    state.promoCode = '';
    el.promoFeedback.textContent = 'Invalid code. Try EDEN10 for 10% off.';
    el.promoFeedback.style.color = '#f87171';
  }
  renderCheckoutSummary();
});

el.bookingForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (state.cart.length === 0) return;

  const ref = 'EDEN-' + Math.floor(100000 + Math.random() * 900000);
  const seatsCopy = [...state.cart];
  state.lastBookedSeats = seatsCopy;

  // Mark seats booked for this match
  seatsCopy.forEach((s) => state.bookedSeatIds.add(`${state.match.id}:${s.id}`));

  const firstSeat = seatsCopy[0];
  const block = getBlock(firstSeat.blockId);
  const seatSummary = seatsCopy
    .map((s) => `${s.rowLabel}${s.seatNumber}`)
    .join(', ');

  el.bookingRefText.textContent = `Booking Ref: ${ref}`;
  el.ticketMatchTitle.textContent = state.match.title;
  el.ticketMatchDate.textContent = `${state.match.date} • ${state.match.time} • Gates open ${state.match.gatesOpen}`;
  el.ticketHolderName.textContent = `${el.buyerName.value.trim()} (${el.buyerEmail.value.trim()})`;

  el.ticketMetaGrid.innerHTML = `
    <div class="eticket-meta-item"><span>Stand &amp; Tier</span><strong>${block.name} (${TIER_CONFIG[firstSeat.tierId].shortLabel})</strong></div>
    <div class="eticket-meta-item"><span>Entry Gate</span><strong>${block.gate}</strong></div>
    <div class="eticket-meta-item"><span>Seats (${seatsCopy.length})</span><strong>${seatSummary}</strong></div>
    <div class="eticket-meta-item"><span>Total Paid</span><strong>${formatINR(getPricingSummary().grandTotal)}</strong></div>
  `;

  drawTicketQR(`${ref}|${state.match.id}|${seatSummary}`);

  // Reset cart
  state.cart = [];
  state.promoDiscount = 0;
  state.promoCode = '';
  renderCart();
  renderStandCards();
  if (state.selectedBlockId && state.selectedTierId) renderSeatPicker();

  el.checkoutFormStep.classList.add('hidden');
  el.ticketSuccessStep.classList.remove('hidden');
});

el.viewBookedSeat3dBtn.addEventListener('click', () => {
  el.checkoutModal.classList.add('hidden');
  if (state.lastBookedSeats.length > 0) {
    const s = state.lastBookedSeats[0];
    openSection(s.blockId, s.tierId, false);
    enterSeatView(s);
  }
});

el.bookMoreBtn.addEventListener('click', () => {
  el.checkoutModal.classList.add('hidden');
});

// Boot initial state
stadium3D.setMatch(state.match);
setLightingUI(state.match.defaultLighting);
renderMatchSelector();
renderStandCards();
renderCart();
