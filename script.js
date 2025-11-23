let photosData = []; // Stores all loaded photos from server 5000
let digilensCollections = [];
let digilensPhotos = []; // Stores photos of selected collection

let currentGallery = "photos"; // "photos" or "digilens"
let currentIndex = 0;

// Pagination Globals
let currentPage = 1;
let isFetching = false;
let hasMorePhotos = true;

/* ============================================================
   LOAD PHOTOS (SERVER 5000) - INFINITE SCROLL
============================================================ */
async function loadPhotos() {
  // Prevent multiple calls or fetching if finished
  if (isFetching || !hasMorePhotos) return;
  isFetching = true;

  try {
    // Fetch with pagination
    const res = await fetch(
      `https://server-photo.vercel.app/api/photos?page=${currentPage}&per_page=30`
    );

    if (!res.ok) throw new Error("Server error");

    const data = await res.json();
    const photosContainer = document.getElementById("photos");

    // Handle array vs object response
    let fetchedResults = Array.isArray(data) ? data : data.results || [];

    // --- STEP 1: DEDUPLICATION FIX ---
    // Create a Set of existing IDs currently in photosData
    const existingIds = new Set(photosData.map((p) => p.id));

    // Filter the NEW data. Only keep photos whose ID is NOT in existingIds
    const newResults = fetchedResults.filter((photo) => !existingIds.has(photo.id));
    
    // --- STEP 2: HANDLE EMPTY OR DUPLICATE ONLY RESPONSES ---
    if (fetchedResults.length === 0) {
      hasMorePhotos = false;
      if (currentPage === 1) {
        photosContainer.innerHTML =
          "<p style='text-align:center; width:100%;'>No photos found</p>";
      }
      isFetching = false;
      return;
    }

    // If we received photos, but they were ALL duplicates (newResults is empty)
    if (newResults.length === 0) {
        // We likely got Page 1 again. Increment page to try skipping past it next time
        currentPage++; 
        isFetching = false;
        return;
    }

    // --- STEP 3: UPDATE STATE ---
    if (currentPage === 1) {
      photosData = newResults;
      photosContainer.innerHTML = "";
    } else {
      photosData = [...photosData, ...newResults];
    }

    // --- STEP 4: RENDER ITEMS ---
    newResults.forEach((photo) => {
      // Find global index for modal logic
      const globalIndex = photosData.indexOf(photo);

      const item = document.createElement("div");
      item.classList.add("masonry-item");

      item.innerHTML = `
        <img src="${photo.urls.small}" alt="" loading="lazy">
        <div class="item-info">
          <div class="info-row">
            <span>
              <span class="material-symbols-rounded icon">visibility</span>
              ${photo.total_views || 0}
            </span>
            <span>
              <span class="material-symbols-rounded icon">download</span>
              ${photo.total_downloads || 0}
            </span>
          </div>
        </div>
      `;

      item.onclick = () => openModal("photos", globalIndex);
      photosContainer.appendChild(item);
    });

    // Increment page for next fetch
    currentPage++;

  } catch (error) {
    console.error("Error loading photos:", error);
  } finally {
    isFetching = false;
  }
}

/* ============================================================
   INFINITE SCROLL LISTENER
============================================================ */
window.addEventListener("scroll", () => {
  // Trigger when 300px from bottom
  if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 300) {
    // Only fetch if Main Gallery is visible
    const digilensGallery = document.getElementById(
      "digilens-gallery-container"
    );
    if (!digilensGallery || digilensGallery.style.display === "none") {
      loadPhotos();
    }
  }
});

/* ============================================================
   LOAD DIGILENS COLLECTIONS (SERVER 5050)
============================================================ */

async function loadDigiLensCollections() {
  try {
    const res = await fetch("https://server-collection-blond.vercel.app/api/digilens/collections");
    const data = await res.json();

    const container = document.getElementById("digilens-collections");
    container.innerHTML = "";
    digilensCollections = data;

    digilensCollections.forEach((collection) => {
      const card = document.createElement("div");
      card.classList.add("collection-card");

      // Grid Images Logic
      let images = [];
      if (collection.preview_photos && collection.preview_photos.length >= 3) {
        images = collection.preview_photos.slice(0, 3).map((p) => p.urls.small);
      } else {
        const cover =
          collection.cover_photo?.urls.small ||
          "https://via.placeholder.com/150";
        images = [cover, cover, cover];
      }

      card.innerHTML = `
        <div class="card-image-grid">
             <img src="${images[0]}" alt="">
             <img src="${images[1]}" alt="">
             <img src="${images[2]}" alt="">
        </div>
        <div class="collection-info">
          <h3>${collection.title}</h3>
          <p>${collection.total_photos} photos &middot; ${
        collection.user?.name || "User"
      }</p>
        </div>
      `;

      card.onclick = () => showCollectionGallery(collection);
      container.appendChild(card);
    });
  } catch (error) {
    console.error("Error collections:", error);
  }
}

/* ============================================================
   LOAD COLLECTION PHOTOS
============================================================ */

function showCollectionGallery(collection) {
  // Hide Collections List, Show Gallery
  document.getElementById("digilens-collections").style.display = "none";
  document.getElementById("digilens-gallery-container").style.display = "block";

  document.getElementById("collection-title").textContent = collection.title;

  loadDigiLensPhotos(collection.id);
}

async function loadDigiLensPhotos(collectionId) {
  try {
    const res = await fetch(
      `https://server-collection-blond.vercel.app/api/digilens/collections/${collectionId}/photos`
    );
    const data = await res.json();

    const gallery = document.getElementById("digilens-gallery");
    gallery.innerHTML = "";

    digilensPhotos = data;

    digilensPhotos.forEach((photo, index) => {
      const item = document.createElement("div");
      item.classList.add("masonry-item");

      const img = document.createElement("img");
      img.src = photo.urls.small;
      img.loading = "lazy";

      item.appendChild(img);
      item.onclick = () => openModal("digilens", index);

      gallery.appendChild(item);
    });
  } catch (error) {
    console.error("Error collection photos:", error);
  }
}

// Back Button Logic
document.getElementById("backBtn").onclick = () => {
  document.getElementById("digilens-gallery-container").style.display = "none";
  document.getElementById("digilens-collections").style.display = "grid";
};

/* ============================================================
   MODAL HANDLER
============================================================ */

function openModal(gallery, index) {
  currentGallery = gallery;
  currentIndex = index;

  let list = gallery === "photos" ? photosData : digilensPhotos;
  let photo = list[index];
  if (!photo) return;

  const modal = document.getElementById("imageModal");
  const modalImage = document.getElementById("modalImage");
  const modalCredit = document.querySelector(".modal-credit");

  modal.style.display = "flex";
  modalImage.src = photo.urls.regular;

  modalCredit.innerHTML = `Photo by <b>${photo.user?.name || "Unknown"}</b>`;
}

function closeModal() {
  document.getElementById("imageModal").style.display = "none";
}

function changePhoto(direction) {
  let list = currentGallery === "photos" ? photosData : digilensPhotos;
  if (direction === "next") currentIndex = (currentIndex + 1) % list.length;
  else currentIndex = (currentIndex - 1 + list.length) % list.length;
  openModal(currentGallery, currentIndex);
}

/* ============================================================
   EVENT LISTENERS
============================================================ */

document.querySelector(".close-btn").onclick = closeModal;
document.querySelector(".next").onclick = () => changePhoto("next");
document.querySelector(".prev").onclick = () => changePhoto("prev");

document.getElementById("imageModal").onclick = (e) => {
  if (e.target === e.currentTarget) closeModal();
};

document.addEventListener("keydown", (e) => {
  if (document.getElementById("imageModal").style.display === "flex") {
    if (e.key === "ArrowRight") changePhoto("next");
    if (e.key === "ArrowLeft") changePhoto("prev");
    if (e.key === "Escape") closeModal();
  }
});

// INIT
loadPhotos();
loadDigiLensCollections();

document.addEventListener("DOMContentLoaded", () => {
  // 1. Select all necessary elements
  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".tab-content");

  // 2. Add click event listener to each button
  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      // --- RESET STATE ---
      // a. Remove 'active' class from ALL buttons
      tabButtons.forEach((btn) => btn.classList.remove("active"));
      // b. Hide ALL content sections
      tabContents.forEach((content) => content.classList.remove("active"));

      // --- ACTIVATE NEW STATE ---
      // c. Add 'active' class to the CLICKED button
      button.classList.add("active");

      // d. Find the target content ID from the button's data attribute
      const targetId = button.getAttribute("data-target");
      const targetContent = document.getElementById(targetId);

      // e. Show the matching content section
      if (targetContent) {
        targetContent.classList.add("active");
      }
    });
  });
});


// script.js
const textElement = document.getElementById('curved-text');
const text = textElement.innerText;
textElement.innerHTML = ''; // Clear the original text

// Split text into characters and calculate rotation
const characters = text.split('');
const radius = 360 / characters.length; // Calculate degrees per character

characters.forEach((char, i) => {
    const span = document.createElement('span');
    span.innerText = char;
    // Rotate each letter based on its index
    span.style.transform = `rotate(${i * radius}deg)`;
    textElement.appendChild(span);
});