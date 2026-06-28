<!-- QUICK INTEGRATION GUIDE: CircularGallery for Zombie Resources -->

<!-- 
This file shows how to integrate the CircularGallery component 
into your existing Green Cloud application
-->

<!-- ================================================================ -->
<!-- OPTION 1: Vanilla JS Integration (Current Setup)                -->
<!-- ================================================================ -->

<!-- 
In your existing index.html, add a section like this to display
the zombie gallery in a dedicated page/modal
-->

<section id="zombie-resources-section" class="page-section" style="display: none;">
  <div style="height: 700px; position: relative;">
    <!-- This container will be populated with the React component -->
    <div id="zombie-gallery-root"></div>
  </div>
</section>

<!-- 
Script to load and render the React component:
-->

<script type="module">
import { createRoot } from 'react-dom';
import ZombieGallery from './ZombieGallery.jsx';

// When user clicks "View Zombie Resources"
function showZombieGallery() {
  const root = createRoot(document.getElementById('zombie-gallery-root'));
  root.render(ZombieGallery({}));
  
  // Show the section
  document.getElementById('zombie-resources-section').style.display = 'block';
}

// Store function globally for easy access
window.showZombieGallery = showZombieGallery;
</script>

<!-- ================================================================ -->
<!-- OPTION 2: Add to Staggered Menu                                 -->
<!-- ================================================================ -->

<!-- 
In your staggered-menu.js, add this menu item:
-->

const menuItem = {
  label: '🧟 Zombie Resources',
  icon: '🧟',
  action: () => {
    window.location.hash = '#/zombie-resources';
    // or: window.showZombieGallery();
  }
};

/* ================================================================ */
/* OPTION 3: Full Page Route (Recommended)                          */
/* ================================================================ */

/*
Create a new file: frontend/zombie-resources.html

Then add to your router/navigation:
*/

// In your navigation setup:
const routes = {
  '/': () => showPage('index.html'),
  '/zombie-resources': () => showPage('zombie-resources.html'),
  '/dashboard': () => showPage('dashboard.html'),
  // ... other routes
};

// Minimal zombie-resources.html:
/*
<!DOCTYPE html>
<html>
<head>
  <title>Zombie Resources | Green Cloud</title>
  <link rel="stylesheet" href="style.css">
  <link rel="stylesheet" href="ZombieGallery.css">
</head>
<body>
  <div id="root"></div>
  <script type="module">
    import { createRoot } from 'react-dom';
    import ZombieGallery from './ZombieGallery.jsx';
    
    const root = createRoot(document.getElementById('root'));
    root.render(ZombieGallery({}));
  </script>
</body>
</html>
*/

/* ================================================================ */
/* OPTION 4: Build with Vite/Webpack (Production)                  */
/* ================================================================ */

/*
1. Update package.json:
*/

{
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "ogl": "^0.37.0"
  },
  "devDependencies": {
    "vite": "^4.0.0",
    "@vitejs/plugin-react": "^3.0.0"
  }
}

/*
2. Create vite.config.js:
*/

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001'
    }
  }
});

/*
3. Create src/main.jsx:
*/

import React from 'react';
import ReactDOM from 'react-dom/client';
import ZombieGallery from './components/ZombieGallery';

ReactDOM.createRoot(document.getElementById('root')).render(
  <ZombieGallery />
);

/*
4. Build command:
*/
// npm run build
// Then serve the dist/ folder with your Express backend

/* ================================================================ */
/* API ENDPOINTS REQUIRED                                           */
/* ================================================================ */

/* 
The backend must provide these endpoints:

1. GET /api/scan
   Returns: { resources: [...], summary: {...}, cached: boolean }

2. POST /api/shutdown (optional, for terminating resources)
   Body: { resourceId, resourceName, resourceType }
   Returns: { success, operationId, message }

See backend/server.js for implementation details
*/

/* ================================================================ */
/* ADDING TO YOUR EXISTING STRUCTURE                               */
/* ================================================================ */

/*
Current structure:
frontend/
  ├── index.html           (main page)
  ├── style.css
  ├── staggered-menu.js    (navigation)
  ├── magic-bento.js       (effects)
  └── ...

New files to add:
frontend/
  ├── CircularGallery.jsx       (component)
  ├── CircularGallery.css       (styles)
  ├── ZombieGallery.jsx         (wrapper)
  ├── ZombieGallery.css         (styles)
  ├── zombie-resources.html     (optional page)
  └── zombie-gallery-demo.html  (demo/reference)
*/

/* ================================================================ */
/* NAVIGATION BUTTONS TO ADD                                        */
/* ================================================================ */

// In your existing staggered-menu.html or navigation:

<nav class="navigation">
  <a href="#/dashboard">Dashboard</a>
  <a href="#/zombie-resources" id="nav-zombie-resources">
    🧟 Zombie Resources
  </a>
  <a href="#/settings">Settings</a>
</nav>

// In your staggered-menu.js, handle the route:

window.addEventListener('hashchange', () => {
  const route = window.location.hash;
  if (route === '#/zombie-resources') {
    window.showZombieGallery();
  }
});

/* ================================================================ */
/* STYLING INTEGRATION                                              */
/* ================================================================ */

/*
Ensure your main style.css includes or doesn't conflict with:
- CircularGallery.css
- ZombieGallery.css

Add to index.html head:
*/

<link rel="stylesheet" href="CircularGallery.css">
<link rel="stylesheet" href="ZombieGallery.css">

/* ================================================================ */
/* TROUBLESHOOTING                                                  */
/* ================================================================ */

/*
Issue: Component not rendering
Solution: Ensure React and ReactDOM are loaded before component

Issue: Gallery shows but images don't load
Solution: Check CORS headers in Express backend
  app.use(cors());

Issue: WebGL errors
Solution: Check browser WebGL support
  console.log(!!window.WebGLRenderingContext);

Issue: Data not fetching
Solution: Verify /api/scan endpoint is working
  fetch('/api/scan').then(r => r.json()).then(console.log);
*/

/* ================================================================ */
/* DEPLOYMENT CHECKLIST                                             */
/* ================================================================ */

/*
✓ Add CircularGallery.jsx and .css
✓ Add ZombieGallery.jsx and .css
✓ Update package.json with React dependencies
✓ Test /api/scan endpoint
✓ Add navigation link to zombie resources
✓ Test WebGL support in target browsers
✓ Verify CORS is enabled
✓ Test on mobile devices
✓ Update README with new component docs
✓ Deploy to production
*/
